# 배포 및 연결
- **GitHub** · Codex Cloud에 프로젝트 원격 저장소를 연결하고 `phase/1-home-library` 브랜치를 push한다. 초기 문서 커밋이 포함된 main을 먼저 등록한 후 PR을 연다.
- **Vercel** · 연결된 GitHub 프로젝트를 Next.js로 가져온다. 유료 플랜 또는 추가 권한이 필요하면 계정에서 약관과 요금을 확인하고 승인한다. 환경 변수 없이도 기기별 저장 모드의 Preview를 배포할 수 있다.
- **Supabase** · 소유자의 프로젝트에 마이그레이션을 적용하기 전에 운영 계정, 리전, 요금제를 확인한다. URL과 publishable key는 .env.example의 이름을 사용한다. 현재 클라이언트에는 인증·DB 연결 어댑터가 필요하다. service-role 키는 클라이언트 변수에 넣지 않는다.
- **OpenAI·스케줄러** · Phase 5에 일일 호출 한도와 비용을 확인한다. 서울 16시는 UTC 07시다. 요금제별 정시 실행, 인증, 타임아웃, 재시도 지원을 검증한다.
- Codex Cloud의 HTTP 포트가 활성화되어 공개 URL이 반환되면 해당 주소에서 체험할 수 있다. 실행 중인 서버와 사용 가능한 링크를 각각 확인한다.

사용자 확인용 비공개 체험은 Codex Sites의 정적 내보내기를 사용할 수 있다. `STATIC_PREVIEW=1 npm run build`로 out을 생성하며, .openai/hosting.json을 해당 결과와 함께 패키징한다. GitHub PR과 운영용 Vercel·Supabase 연결은 별도다.
