# 아키텍처
Next.js App Router, React, TypeScript, Tailwind CSS와 CSS 디자인 토큰을 사용한다. 체험 앱은 단일 경로에서 탭을 열고 Local Storage에 레시피·즐겨찾기·일자별 추천과 선택을 보존한다. 서울 날짜 키는 탭 복귀 시와 앱을 연 상태에서 갱신한다.
- `lib/recipes.ts`는 Zod 입력 검증, 중복 비교, 인분 환산, 연속 병렬 그룹의 소요시간 및 샘플 추천을 처리한다. JSON Schema는 `node lib/export-schema.mjs`로 다시 생성한다. 병렬 그룹의 연속 배치 검사는 실행 시 수행한다.
- Postgres 마이그레이션은 초기 운영 데이터의 관계와 RLS를 정의한다. 현재 앱은 브라우저 저장 모드이며 Supabase 설정을 제공하면 계정 모드를 활성화한다.
- shadcn/ui는 평가 후보였다. Phase 1은 토큰과 브라우저 표준 dialog·form을 사용한다. Vercel, Supabase, OpenAI, 스케줄러는 단계별로 연결 및 요금제 검증을 수행한다.

Supabase 구성이 있으면 이메일 링크로 로그인하고 가구의 레시피·추천 및 계정별 즐겨찾기를 읽는다. 쓰기 RPC는 가족 소속 확인, 리비전 비교, 데이터 갱신을 한 트랜잭션에서 수행한다. 충돌 시 최신 내용을 다시 읽고 사용자가 변경을 재시도한다. 동기화는 로그인·재접속 및 저장을 기준으로 한다. 브라우저 체험 데이터는 별도로 보관한다.
