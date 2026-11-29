import {expect,test} from "@playwright/test";
import {readFileSync} from "node:fs";
import {recipeSchema} from "../lib/recipes";
const seed=recipeSchema.array().parse(JSON.parse(readFileSync(new URL("../data/recipes.json",import.meta.url),"utf8")));
test("home recommendations and selection persist after reload",async({page})=>{
  await page.goto("/");
  await expect(page.locator(".meal")).toHaveCount(3);
  await expect(page.locator(".meal img").first()).toBeVisible();
  await page.getByRole("button",{name:"1번 메뉴 다시 추천"}).click();
  await page.getByRole("button",{name:"전체 다시 추천"}).click();
  const title=await page.locator(".meal-title").first().innerText();
  await page.getByRole("button",{name:"오늘 저녁으로 선택",exact:true}).first().click();
  await page.reload();
  await expect(page.locator(".meal-title").first()).toHaveText(title);
  await expect(page.getByRole("button",{name:"오늘 저녁으로 선택됨"})).toBeVisible();
  await page.getByRole("button",{name:"식단",exact:true}).click();
  await expect(page.locator(".meal-title")).toHaveText(title);
});
test("library imports, flags duplicates, scales, edits and deletes",async({page})=>{
  await page.goto("/");
  await page.getByRole("button",{name:"레시피",exact:true}).click();
  await page.getByRole("button",{name:"가져오기",exact:true}).click();
  const input=page.getByRole("textbox",{name:"가져올 내용"});
  await input.fill(JSON.stringify(seed[0]));
  await page.getByRole("button",{name:"JSON 가져오기"}).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("이미 있어요");
  await input.fill(JSON.stringify({...seed[0],name:"검증용 저녁",main:"검증용 닭고기"}));
  await page.getByRole("button",{name:"JSON 가져오기"}).click();
  await page.getByRole("textbox",{name:"메뉴 또는 식재료 검색"}).fill("검증용");
  await expect(page.locator(".meal")).toHaveCount(1);
  await expect(page.getByText("JSON 가져오기 · 검토 대기")).toBeVisible();
  await page.getByRole("button",{name:"검증용 저녁",exact:true}).click();
  await page.getByRole("spinbutton",{name:"인분"}).fill("2");
  await expect(page.getByText("닭다리살 250 g")).toBeVisible();
  await expect(page.getByText(/전체 20분/)).toBeVisible();
  await page.getByRole("button",{name:"수정",exact:true}).click();
  await page.getByRole("textbox",{name:"식단명",exact:true}).fill("검증용 식단 수정");
  await page.getByRole("button",{name:"저장",exact:true}).click();
  await page.getByRole("button",{name:"검증용 식단 수정",exact:true}).click();
  await page.getByRole("button",{name:"삭제",exact:true}).click();
  await page.getByRole("button",{name:"삭제 확인",exact:true}).click();
  await expect(page.getByText("조건에 맞는 레시피가 없어요.")).toBeVisible();
});
for(const [width,height,columns] of [[390,844,1],[820,1180,2],[1180,820,3]]){
  test(`responsive ${width}×${height}`,async({page})=>{
    await page.setViewportSize({width,height});await page.goto("/");
    await expect(page.getByRole("navigation")).toBeVisible();
    expect(await page.locator(".meal-grid").evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(" ").length)).toBe(columns);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    if(columns===3){
      await page.evaluate(()=>document.fonts.ready);
      const action=await page.locator(".choose").first().boundingBox();
      const navigation=await page.getByRole("navigation").boundingBox();
      expect(action!.y+action!.height).toBeLessThanOrEqual(navigation!.y);
    }
  });
}

test("favorites and natural-language draft work in the library",async({page})=>{
  await page.goto("/");
  await page.getByRole("button",{name:"간장 닭다리살 덮밥 즐겨찾기"}).click();
  await page.getByRole("button",{name:"레시피",exact:true}).click();
  await page.getByRole("button",{name:"즐겨찾기",exact:true}).click();
  await expect(page.locator(".meal")).toHaveCount(1);
  await page.getByRole("button",{name:"즐겨찾기",exact:true}).click();
  const download=page.waitForEvent("download");
  await page.getByRole("button",{name:"JSON 내보내기"}).click();
  expect((await download).suggestedFilename()).toBe("family-recipes.json");
  await page.getByRole("button",{name:"가져오기",exact:true}).click();
  await page.getByRole("textbox",{name:"가져올 내용"}).fill("양파 볶음\n양파 100g\n1. 양파를 볶아요 (5분)\n소금 약간");
  await page.getByRole("button",{name:"텍스트 구조화"}).click();
  await expect(page.getByRole("textbox",{name:"식단명",exact:true})).toHaveValue("양파 볶음");
  await expect(page.getByRole("textbox",{name:"재료명",exact:true})).toHaveValue("양파");
  await expect(page.getByRole("spinbutton",{name:"수량",exact:true})).toHaveValue("100");
  await expect(page.getByRole("textbox",{name:"시간 절약",exact:true})).toHaveValue("소금 약간");
});
