# 오늘, 뭐 먹지?
Family Meal Planner v2.0 · 4인 가족을 기본으로 하는 한국어 저녁 식단 웹앱.

## Phase 1 체험
홈에서 샘플 식단 3개 중 하나를 고르고, 하단 **식단**에서 저장한 메뉴를 확인할 수 있다. **레시피**에서 검색, 즐겨찾기, 등록·수정·복제·삭제, JSON 또는 텍스트 가져오기를 할 수 있다. 체험 모드는 기기별 브라우저 저장소를 사용한다. 샘플 레시피와 음식 사진은 UI 테스트용이며 실제 조리 검증 기록은 없다.

## Codex Cloud에서 실행
Node.js 24와 npm을 사용한다.
```bash
npm ci
npm run dev -- --hostname 0.0.0.0
```
`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run e2e`로 검증한다. E2E는 빌드 후 실행하며 설치된 Chromium을 쓸 때는 `CHROMIUM_PATH`를 지정한다.

운영 범위와 결과는 PROJECT_STATUS.md와 TEST_REPORT.md, 외부 연결은 DEPLOYMENT.md를 참고한다.
