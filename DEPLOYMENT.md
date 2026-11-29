# 배포 및 연결
- **GitHub** · `sunsweety7-dev/myRecipe`에 Phase 1 PR #1이 병합됐다. 인증과 동기화 변경은 `phase/1-cloud-sync`로 검토한다.
- **Vercel** · 연결된 GitHub 프로젝트를 Next.js로 가져온다. 유료 플랜 또는 추가 권한이 필요하면 계정에서 약관과 요금을 확인하고 승인한다. 환경 변수 없이도 기기별 저장 모드의 Preview를 배포할 수 있다.
- **Supabase** · 소유자의 프로젝트에 마이그레이션을 적용하기 전에 운영 계정, 리전, 요금제를 확인한다. `supabase/migrations`의 SQL을 번호순으로 적용한다. Vercel Preview 설정에 `NEXT_PUBLIC_SUPABASE_URL`과 `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`를 지정하고 다시 배포한다. service-role 키는 클라이언트 변수에 넣지 않는다. Supabase Auth에서 Email 제공자를 활성화하고 Site URL 및 허용 redirect URL에 사용할 정확한 iPad 체험 URL을 등록한다. 여러 테스트 주소를 쓰면 필요한 각 주소를 등록한다.
- **OpenAI·스케줄러** · Phase 5에 일일 호출 한도와 비용을 확인한다. 서울 16시는 UTC 07시다. 요금제별 정시 실행, 인증, 타임아웃, 재시도 지원을 검증한다.
- Codex Cloud의 HTTP 포트가 활성화되어 공개 URL이 반환되면 해당 주소에서 체험할 수 있다. 실행 중인 서버와 사용 가능한 링크를 각각 확인한다.

사용자 확인용 비공개 체험은 Codex Sites의 정적 내보내기를 사용할 수 있다. `STATIC_PREVIEW=1 npm run build`로 out을 생성하며, .openai/hosting.json을 해당 결과와 함께 패키징한다. GitHub PR과 운영용 Vercel·Supabase 연결은 별도다.

## 검증 순서
1. iPad의 가족 프로필에서 로그인 링크를 받고 같은 브라우저에서 연다.
2. 레시피를 저장하고 오늘의 식단을 고른 후 다른 기기의 같은 계정으로 접속하거나 새로고침한다.
3. 별도 계정으로 로그인해 앞 계정 데이터가 조회되지 않는지 확인한다.
4. 같은 계정의 두 기기에서 오래된 화면으로 편집하여 서버가 충돌을 안내하고 최신 데이터를 다시 읽는지 확인한다.
