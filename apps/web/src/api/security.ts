export interface TrustedClickEventLike {
  readonly isTrusted?: boolean;
  readonly nativeEvent?: { readonly isTrusted?: boolean } | null;
}

/**
 * 严格核验高危审批与变更按钮点击来源于真实浏览器人类输入（`isTrusted === true`），
 * 100% 拦截页面脚本调用 `.click()` 或 `dispatchEvent(new MouseEvent('click'))` 等非可信触发。
 */
export function isTrustedUserClick(
  event: TrustedClickEventLike | null | undefined,
): boolean {
  return Boolean(
    event && event.isTrusted === true && event.nativeEvent?.isTrusted === true,
  );
}
