import { expect, type Page } from '@playwright/test'

/** Waits until the 3D scene is mounted and the camera has settled. */
export async function waitForScene(page: Page) {
  const isSettled = () => !!(window as unknown as { __scene?: { settled(): boolean } }).__scene?.settled()
  await page.waitForFunction(isSettled, null, { timeout: 40_000 })
  // Still settled a moment later: a camera move starts two frames after a click.
  await page.waitForTimeout(400)
  await page.waitForFunction(isSettled, null, { timeout: 20_000 })
}

export async function flatScreenPos(page: Page, id: string) {
  const pos = await page.evaluate(
    (flatId) =>
      (window as unknown as { __scene: { screenPos: (id: string) => { x: number; y: number; visible: boolean } | null } }).__scene.screenPos(flatId),
    id,
  )
  expect(pos).not.toBeNull()
  return pos!
}

/** For tests that do not depend on the window size: a small one draws faster. */
export async function smallWindow(page: Page) {
  if (page.viewportSize()!.width > 640) await page.setViewportSize({ width: 640, height: 480 })
}
