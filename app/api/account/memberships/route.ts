import { funnelRequestContext } from '@/lib/part2FunnelServer'
import { after, NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getAuthenticatedRequestContext } from '@/lib/user-auth'
import { isFutureGraduationYear } from '@/lib/policy/operations'
import { isGraduationYearAllowed } from '@/lib/policy/adultEligibility'
import { SCHOOL_TYPE_LABELS, type SchoolType } from '@/types/school'
import { notifyNewRosterMember } from '@/lib/push/send'
import { syncOnboardingProgressSafely } from '@/lib/onboarding'
import { getSafeMembershipError, hasAccountOnboardingWriteAccess } from '@/lib/publicAccountLaunch'
import { GROWTH_VISIT_COOKIE, GROWTH_TOKEN_PATTERN } from '@/lib/growthReferral'

const GradeClassSchema = z.object({
  grade_number: z.number().int().min(1).max(6),
  class_number: z.number().int().min(1).max(100),
}).strict()

const MembershipSchema = z.object({
  school_id: z.string().uuid(),
  graduation_year: z.number().int().min(1900).max(2200),
  grade_classes: z.array(GradeClassSchema).max(6),
  show_in_school_roster: z.boolean(),
}).strict().superRefine((value, context) => {
  const grades = value.grade_classes.map((row) => row.grade_number)
  if (new Set(grades).size !== grades.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'duplicate grade' })
  }
})
const CURRENT_STUDENT_SCHOOL_ERROR = '재학 중인 학교는 등록할 수 없어요.'
const DeleteSchema =z.object({ membership_id: z.string().uuid() })
const VisibilitySchema = z.object({
  membership_id: z.string().uuid(),
  visible: z.boolean(),
}).strict()
export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedRequestContext(request)
  if (!auth) return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 })

  let body: unknown
  try { body = await request.json() } catch {
    return NextResponse.json({ error: '잘못된 요청입니다.' }, { status: 400 })
  }
  const parsed = MembershipSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: '학교 이력 입력값을 확인해 주세요.' }, { status: 400 })

  if (isFutureGraduationYear(parsed.data.graduation_year)) return NextResponse.json({ error: '미래 졸업연도는 저장할 수 없습니다.' }, { status: 400 })
  // v2-02: 학교 유형은 DB public.schools 값으로만 판단하고, 재학 중인 졸업연도는 저장 전에 거부한다.
  const { data: school } = await auth.client.from('schools').select('school_type').eq('id', parsed.data.school_id).maybeSingle()
  const schoolType = (school as { school_type?: SchoolType } | null)?.school_type
  if (!schoolType || !(schoolType in SCHOOL_TYPE_LABELS)) return NextResponse.json({ error: '학교 이력 입력값을 확인해 주세요.' }, { status: 400 })
  if (!isGraduationYearAllowed(schoolType, parsed.data.graduation_year)) return NextResponse.json({ error: CURRENT_STUDENT_SCHOOL_ERROR }, { status: 400 })
  const writeAllowed = await hasAccountOnboardingWriteAccess(
    auth.client,auth.user.id,'school_membership','school_membership',
  )
  if (!writeAllowed) return NextResponse.json({error:'학교 이력 저장은 아직 준비 중입니다.'},{status:403})

  const { data: access } = await auth.client.rpc('has_current_adult_access', { target_user_id: auth.user.id })
  if (access !== true) return NextResponse.json({ error: '성인 확인과 필수 동의가 필요합니다.' }, { status: 403 })

  const { data: profile } = await auth.client
    .from('private_profiles')
    .select('id')
    .eq('owner_user_id', auth.user.id)
    .maybeSingle()
  if (!profile) return NextResponse.json({ error: '내 프로필을 먼저 만들어 주세요.' }, { status: 409 })

  // owner_user_id and profile_id are derived inside the database from auth.uid().
  const growthProof = request.cookies.get(GROWTH_VISIT_COOKIE)?.value
  if (growthProof && GROWTH_TOKEN_PATTERN.test(growthProof)) {
    // Optional attribution failure never blocks the existing membership workflow.
    try { await auth.client.rpc('bind_school_growth_visit', { requested_proof: growthProof }) } catch { /* optional */ }
  }
  const membershipArguments = {
    requested_school_id: parsed.data.school_id,
    requested_graduation_year: parsed.data.graduation_year,
    requested_grade_classes: parsed.data.grade_classes,
    requested_roster_consent: parsed.data.show_in_school_roster,
  }
  const funnel = funnelRequestContext(request)
  let result = await auth.client.rpc('part2_add_own_school_membership', {
    ...membershipArguments, requested_source: funnel.source, requested_browser: funnel.browser,
  })
  // A not-yet-applied optional measurement wrapper must not close signup.
  // Never retry a timeout or a real owner error: a save may already have happened.
  if (result.error?.code === 'PGRST202' || result.error?.code === '42883') {
    result = await auth.client.rpc('add_own_school_membership_with_roster', membershipArguments)
  }
  const { data, error } = result
  if (error) {
    const safeMessage=getSafeMembershipError(error)
    if(safeMessage)return NextResponse.json({error:safeMessage},{status:409})
    return NextResponse.json({ error: '학교 이력을 저장할 수 없습니다.' }, { status: 500 })
  }
  await syncOnboardingProgressSafely(auth.client,auth.user.id,'direct')
  // v2-09a: 명단 표시를 켠 새 등록만 같은 학교·연도 우리 반 회원에게 알린다(응답 뒤, 실패해도 등록 결과 불변).
  if (parsed.data.show_in_school_roster) {
    const actorUserId = auth.user.id
    after(async () => { await notifyNewRosterMember({ actorUserId, schoolId: parsed.data.school_id, graduationYear: parsed.data.graduation_year }) })
  }
  return NextResponse.json({ membership: data }, { status: 201 })
}

export async function PATCH(request: NextRequest) {
  const auth = await getAuthenticatedRequestContext(request)
  if (!auth) return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 })
  let body: unknown
  try { body = await request.json() } catch {
    return NextResponse.json({ error: '잘못된 요청입니다.' }, { status: 400 })
  }
  const parsed = VisibilitySchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: '학교 명단 공개 설정을 확인해 주세요.' }, { status: 400 })

  const { error } = await auth.client.rpc('set_own_school_roster_visibility', {
    target_membership_id: parsed.data.membership_id,
    requested_visible: parsed.data.visible,
  })
  if (error) return NextResponse.json({ error: '학교 명단 공개 설정을 변경할 수 없습니다.' }, { status: 409 })
  return NextResponse.json({ visible: parsed.data.visible })
}

export async function DELETE(request: NextRequest) {
  const auth = await getAuthenticatedRequestContext(request)
  if (!auth) return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 })
  let body: unknown
  try { body = await request.json() } catch {
    return NextResponse.json({ error: '잘못된 요청입니다.' }, { status: 400 })
  }
  const parsed = DeleteSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: '학교 이력을 확인해 주세요.' }, { status: 400 })

  const { error } = await auth.client.rpc('delete_own_school_membership', {
    target_membership_id: parsed.data.membership_id,
  })
  if (error) return NextResponse.json({ error: '학교 이력을 삭제할 수 없습니다.' }, { status: 500 })
  return NextResponse.json({ deleted: true })
}
