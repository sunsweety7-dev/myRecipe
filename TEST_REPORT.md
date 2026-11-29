# 테스트 결과
Node.js 24 · Chromium · Codex Cloud.
| 실행 | 결과 |
|---|---|
| `npm run typecheck` | 통과 |
| `npm run lint` | 경고 없이 통과 |
| `npm run build` | Production 빌드 통과 |
| `npm test` | 8개 통과. 입력 검증, 중복, 병렬 시간, 인분, 서울 날짜, 검토 대기 제외, PGlite PostgreSQL RLS 및 유일 제약 포함 |
| `CHROMIUM_PATH=/usr/bin/chromium npm run e2e` | 6개 통과. 추천·선택 재접속, JSON 중복·가져오기·수정·삭제, 인분, 즐겨찾기·내보내기·텍스트 초안, 모바일과 태블릿 가로·세로 레이아웃 |
| Codex Cloud 내부 HTTP | 3000 포트 앱 응답 확인. 포털 URL 미반환 |
| Codex Sites 비공개 배포 | 정적 내보내기 성공, 배포 성공 응답과 실제 URL 확인 |
| 실제 iPad Safari, 원격 Supabase와 Vercel | 미실행. Chromium에서 390×844, 820×1180, 1180×820 뷰포트를 확인 |
| Phase 2–6 기능 | 구현 전이라 미실행 |

패키지 설치는 쓰기 가능한 npm 캐시로 재시도했다. Pretendard CDN 경로의 404는 배포 패키지로 교체했다. Playwright 실행 중 JSON import와 테스트의 경고 영역이 충돌하는 문제를 수정하고 재검증했다. Sites 관리형 내부 미리보기는 Next CLI와 플래그가 호환되지 않았다.

프로젝트 이름 변경 후 정적 빌드 및 화면·문서 표기 확인.
