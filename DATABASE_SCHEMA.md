# 데이터베이스
`supabase/migrations/202611290001_foundation.sql`은 Phase 1 기반이다.

```mermaid
erDiagram
  USERS ||--o{ HOUSEHOLD_MEMBERS : joins
  HOUSEHOLDS ||--o{ HOUSEHOLD_MEMBERS : contains
  HOUSEHOLDS ||--o{ RECIPES : owns
  RECIPES ||--o{ RECIPE_VERSIONS : snapshots
  HOUSEHOLDS ||--o{ DAILY_RECOMMENDATIONS : stores
  DAILY_RECOMMENDATIONS ||--o{ RECOMMENDATION_ITEMS : contains
  RECIPES ||--o{ RECOMMENDATION_ITEMS : references
  RECIPES o|--o{ DAILY_RECOMMENDATIONS : selected
  HOUSEHOLD_MEMBERS ||--o{ FAVORITES : saves
  RECIPES ||--o{ FAVORITES : bookmarked
```

가족 범위를 포함한 복합 외래키가 교차 참조를 방지한다. 일자별 추천은 가족·일자를 기본키로 사용한다. 추천 항목은 위치와 레시피가 중복되지 않는다. 멤버십은 운영자만 프로비저닝하며 RLS가 가족별 레시피·추천과 개인별 즐겨찾기를 제한한다. 기준 시드인 `data/recipes.json`은 브라우저에서 로드하며 연결 후 운영자가 테스트 가구에 가져올 수 있다.
레시피의 상세는 현재 JSONB로 저장하도록 설계했다. recipe_components, recipe_ingredients, recipe_steps, recipe_substitutions 및 recipe_reviews 분리와 버전 자동 생성은 인증·DB 연결과 함께 계획에 남아 있다. Phase 2–6의 가족 선호, 식재료·별칭, 재고, 식단 계획·이력·평가, 장보기, 재고 거래, 조리 세션, 자동화 및 AI 로그 테이블은 해당 기능 구현 시 추가한다.
