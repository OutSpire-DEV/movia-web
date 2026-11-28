import { expect, type Page, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("movia.language.v1"))
      localStorage.setItem("movia.language.v1", "한국어");
  });
});

async function enterAppFromLogin(page: Page) {
  await page.getByRole("button", { name: /Google로 계속하기/ }).click();
}

async function enterApp(page: Page) {
  await page.getByRole("button", { name: "건너뛰기" }).click();
  await enterAppFromLogin(page);
}

test.beforeEach(async ({ page }) => {
  await page.route("https://images.unsplash.com/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="500"><rect width="300" height="500" fill="#292137"/></svg>',
    }),
  );
  await page.route("https://fonts.googleapis.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/css", body: "" }),
  );
});

test("홈에서 알림과 추천 정보를 확인하고 구독한 크리에이터의 최신 콘텐츠를 본다", async ({
  page,
}) => {
  await page.goto("/");
  await enterApp(page);
  const recommended = page.getByRole("region", { name: "추천 챌린지" });
  const card = recommended.getByRole("article", { name: "Magnetic Move 챌린지", exact: true });
  await expect(card.getByText("MISO", { exact: true })).toBeVisible();
  await expect(card.getByText("조회수 8.2M", { exact: true })).toBeVisible();
  const like = card.getByRole("button", { name: /^Magnetic Move 좋아요 / });
  await expect(like).toHaveAccessibleName("Magnetic Move 좋아요 284,000개");
  await like.click();
  await expect(like).toHaveAttribute("aria-pressed", "true");
  await expect(like).toHaveAccessibleName("Magnetic Move 좋아요 284,001개");
  await page.getByRole("button", { name: "알림", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("새 알림 3개를 모두 확인했어요.");
  const subscribed = page.getByRole("region", { name: "구독한 크리에이터의 최신 영상" });
  await expect(
    subscribed.getByText("아직 구독한 크리에이터가 없어요", { exact: true }),
  ).toBeVisible();
  await subscribed.getByRole("button", { name: "크리에이터 찾아보기" }).click();
  await expect(page.getByRole("button", { name: "크리에이터", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: /REN.*@ren\.jp/ }).click();
  await page.getByRole("button", { name: "팔로우", exact: true }).click();
  await expect(page.getByRole("button", { name: "팔로잉", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "뒤로", exact: true }).click();
  await page.getByRole("button", { name: "홈", exact: true }).click();
  await expect(
    subscribed.getByRole("heading", { name: "Tokyo Drift Step", exact: true }),
  ).toBeVisible();
  await expect(subscribed.getByRole("article")).toHaveCount(1);
  await expect(page.getByText("국가별 트렌드", { exact: true })).toHaveCount(0);
  await expect(page.getByText("인기 인플루언서", { exact: true })).toHaveCount(0);
});

test("챌린지 보드에서 스텝 영상을 재생하고 해당 챌린지와 크리에이터를 연다", async ({ page }) => {
  await page.goto("/");
  await enterApp(page);
  await page.getByRole("button", { name: "챌린지", exact: true }).click();
  const board = page.getByRole("region", { name: "트렌딩 챌린지" });
  const card = board.getByRole("article", { name: "Tokyo Drift Step" });
  await card.getByRole("button", { name: "시청", exact: true }).click();
  const video = card.getByLabel("Tokyo Drift Step 스텝 데모", { exact: true });
  await expect
    .poll(() => video.evaluate((node: HTMLVideoElement) => node.currentTime))
    .toBeGreaterThan(0.1);
  await card.getByRole("button", { name: "챌린지 하기" }).click();
  await expect(page.getByText("TOKYO DRIFT STEP · OFFICIAL", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "뒤로", exact: true }).click();
  await page
    .getByRole("region", { name: "주목받는 크리에이터" })
    .getByRole("button", { name: /REN.*@ren/ })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: /REN/ })).toBeVisible();
  await page.getByRole("button", { name: "프레임 사용", exact: true }).press("Enter");
  await expect(
    page.getByRole("heading", { level: 1, name: "Tokyo Drift Step", exact: true }),
  ).toBeVisible();
});

test("즐겨찾기와 팔로우를 화면 이동 및 새로고침 후 복원한다", async ({ page }) => {
  await page.goto("/");
  await enterApp(page);
  await page.getByRole("button", { name: "탐색", exact: true }).click();
  await page.getByRole("button", { name: "실시간 트렌드", exact: true }).click();
  const row = page.getByRole("article", { name: "Tokyo Drift Step", exact: true });
  const detail = row.getByRole("button", { name: "Tokyo Drift Step", exact: true });
  const join = row.getByRole("button", { name: "챌린지 하기", exact: true });
  await expect(join).toBeVisible();
  const detailBox = await detail.boundingBox();
  const joinBox = await join.boundingBox();
  if (!detailBox || !joinBox) throw new Error("챌린지 상세와 참여 버튼의 위치가 필요해요.");
  expect(joinBox.x).toBeGreaterThanOrEqual(detailBox.x + detailBox.width);
  await join.click();
  await expect(page.getByText("TOKYO DRIFT STEP · OFFICIAL", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "뒤로", exact: true }).click();
  await page.getByRole("heading", { name: "Tokyo Drift Step", exact: true }).click();
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await page.getByRole("button", { name: /REN.*@ren\.jp/ }).click();
  await page.getByRole("button", { name: "팔로우", exact: true }).click();
  await expect(page.getByRole("button", { name: "팔로잉", exact: true })).toBeVisible();
  await page.reload();
  await enterAppFromLogin(page);
  await page.getByRole("button", { name: "MY", exact: true }).click();
  await expect(page.locator(".my-stats")).toMatchAriaSnapshot("- text: /팔로잉 1명/");
  await expect(page.getByText("Coming Soon", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tokyo Drift Step", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "다시 보기", exact: true }).click();
  await expect
    .poll(() =>
      page
        .getByLabel("Tokyo Drift Step 스텝 데모", { exact: true })
        .evaluate((node: HTMLVideoElement) => node.currentTime),
    )
    .toBeGreaterThan(0.1);
  await page.getByRole("button", { name: "Tokyo Drift Step", exact: true }).click();
  await page.getByRole("button", { name: /REN.*@ren\.jp/ }).click();
  await expect(page.getByRole("button", { name: "팔로잉", exact: true })).toBeVisible();
});

test("보관함 즐겨찾기 카드를 키보드와 마우스로 열고 좋아요를 따로 누른다", async ({ page }) => {
  await page.goto("/");
  await enterApp(page);
  const open = page.getByRole("button", { name: "Magnetic Move 챌린지 보기", exact: true });
  await open.click();
  const save = page.getByRole("button", { name: "저장", exact: true });
  await save.click();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "뒤로", exact: true }).click();
  await page.getByRole("button", { name: "MY", exact: true }).click();
  await page.getByRole("button", { name: /보관함/ }).click();

  const favorites = page.getByRole("button", { name: "즐겨찾기", exact: true });
  await favorites.click();
  const card = page.getByRole("article").filter({ has: open });
  const like = card.getByRole("button", { name: "좋아요", exact: true });
  await like.click();
  await expect(like).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { level: 1, name: "보관함" })).toBeVisible();

  await favorites.focus();
  await page.keyboard.press("Tab");
  await expect(open).toBeFocused();
  await page.keyboard.press("Enter");
  const detail = page.getByRole("heading", { level: 1, name: "Magnetic Move", exact: true });
  await expect(detail).toBeVisible();

  await page.getByRole("button", { name: "뒤로", exact: true }).click();
  await favorites.click();
  await card.click({ position: { x: 12, y: 65 } });
  await expect(detail).toBeVisible();
});

test("설정에서 화면 테마를 즉시 바꾸고 화면 이동 및 새로고침 후 복원한다", async ({ page }) => {
  await page.goto("/");
  await enterApp(page);
  await page.getByRole("button", { name: "MY", exact: true }).click();
  await page.getByRole("button", { name: "설정", exact: true }).click();
  await expect(page.getByRole("radio", { name: "라이트 모드" })).toBeChecked();
  await expect(page.locator(".my-profile-card")).toHaveCSS("color", "rgb(33, 27, 48)");

  await page.getByRole("radio", { name: "다크 모드" }).check();
  await expect(page.locator(".my-profile-card")).toHaveCSS("color", "rgb(247, 246, 251)");
  await page.getByRole("button", { name: "탐색", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "챌린지, 크리에이터, 음악 검색" })).toHaveCSS(
    "color",
    "rgb(247, 246, 251)",
  );

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await enterAppFromLogin(page);
  await page.getByRole("button", { name: "MY", exact: true }).click();
  await page.getByRole("button", { name: "설정", exact: true }).click();
  await expect(page.getByRole("radio", { name: "다크 모드" })).toBeChecked();
  await page.getByRole("radio", { name: "다크 모드" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("radio", { name: "라이트 모드" })).toBeChecked();
  await expect(page.locator(".my-profile-card")).toHaveCSS("color", "rgb(33, 27, 48)");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("목록 실패 후 재시도로 데이터를 다시 불러온다", async ({ page }) => {
  await page.goto("/?mock=error");
  await enterApp(page);
  await expect(page.getByRole("alert").first()).toBeVisible();
  await page.evaluate(() => history.replaceState(null, "", "/"));
  await page.getByRole("button", { name: "다시 시도", exact: true }).last().click();
  await expect(page.getByRole("heading", { name: "Magnetic Move", exact: true })).toBeVisible();
});

test("목록이 비어 있어도 빈 상태를 표시한다", async ({ page }) => {
  await page.goto("/?mock=empty");
  await enterApp(page);
  await expect(page.getByRole("heading", { name: "등록된 챌린지가 없어요" })).toBeVisible();
});

test("크리에이터 수정은 같은 항목을 갱신하고 새로고침 후에도 유지된다", async ({ page }) => {
  async function enterCreator() {
    await enterAppFromLogin(page);
    await page.getByRole("button", { name: "MY", exact: true }).click();
    await page.getByRole("button", { name: /크리에이터 스튜디오로 전환/ }).click();
    await page.getByRole("button", { name: "챌린지", exact: true }).click();
  }
  await page.goto("/");
  await page.getByRole("button", { name: "건너뛰기" }).click();
  await enterCreator();
  const card = page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name: "Magnetic Move", exact: true }) });
  await card.getByRole("button", { name: "수정", exact: true }).click();
  await page.getByRole("textbox", { name: "챌린지 제목" }).fill("Magnetic Browser Edit");
  await page.getByRole("button", { name: "다음 단계", exact: true }).click();
  await page.getByRole("button", { name: "다음 단계", exact: true }).click();
  await page.getByRole("button", { name: "변경 사항 저장", exact: true }).click();
  await expect(page.getByRole("heading", { name: "챌린지를 수정했어요" })).toBeVisible();
  await page.getByRole("button", { name: "챌린지 관리하기" }).click();
  await expect(
    page.getByRole("heading", { name: "Magnetic Browser Edit", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.reload();
  await enterCreator();
  await expect(
    page.getByRole("heading", { name: "Magnetic Browser Edit", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(1);
});

test("느린 목록 요청 중에는 로딩을 표시하고 응답 후 홈을 연다", async ({ page }) => {
  await page.goto("/?mock=slow&latency=3000");
  await enterApp(page);
  await expect(
    page.getByRole("region", { name: "추천 챌린지", exact: true }).getByRole("status"),
  ).toContainText("불러오는 중이에요");
  await expect(page.getByRole("heading", { name: "Magnetic Move", exact: true })).toBeVisible();
});

test("촬영 초안을 저장하고 새로고침 뒤 재개하여 게시 기록으로 보관한다", async ({ page }) => {
  await page.goto("/");
  await enterApp(page);
  await page.getByRole("button", { name: "촬영", exact: true }).click();
  await page.getByRole("button", { name: /선택하고 촬영 시작/ }).click();
  await page.getByRole("button", { name: "카메라 접근 허용" }).click();
  await page.getByRole("button", { name: "녹화 시작" }).click();
  await expect(page.getByText("REC 00:01", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "녹화 종료" }).click();
  await page.getByRole("textbox", { name: "영상 제목" }).fill("서울 초안 테스트");
  await page.getByRole("button", { name: "초안 저장", exact: true }).click();
  await expect(page.getByText("이 브라우저의 보관함에 초안을 저장했어요.")).toBeVisible();
  await page.reload();
  await enterAppFromLogin(page);
  await page.getByRole("button", { name: "MY", exact: true }).click();
  await page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name: "서울 초안 테스트", exact: true }) })
    .getByRole("button", { name: "이어서 편집" })
    .click();
  await expect(page.getByRole("textbox", { name: "영상 제목" })).toHaveValue("서울 초안 테스트");
  await page.getByRole("button", { name: "챌린지 제출", exact: true }).click();
  await expect(page.getByRole("heading", { name: "게시 기록을 저장했어요" })).toBeVisible();
  await expect(page.getByText(/게시 기록을 이 기기에 저장했어요/)).toBeVisible();
  await expect(page.getByText("게시 완료", { exact: true })).toBeVisible();
});
