import type { AppLocale } from '../i18n/locale';

/** 已知计费拒绝只展示可公开的原因，不拼接上游原文和钱包金额。 */
export function agentRestriction(code: string | undefined, locale: AppLocale, status?: number, delay?: unknown) {
  const en = locale === 'en-US';
  switch (code?.toLowerCase()) {
    case 'billing_subject_unmapped':
      return en ? 'Your billing account is not linked. Contact your administrator.' : '个人计费账户尚未关联，请联系管理员。';
    case 'user_budget_exceeded':
      return en ? 'Your budget limit was reached. Check your usage in GTA.' : '个人预算已达上限，请到 GTA 查看用量。';
    case 'group_budget_exceeded':
      return en ? 'Your group budget limit was reached. Contact your administrator.' : '所在组的预算已达上限，请联系管理员。';
    case 'tenant_budget_exceeded':
      return en ? 'The tenant budget limit was reached. Contact your administrator.' : '租户预算已达上限，请联系管理员。';
    case 'agent_budget_exceeded':
      return en ? 'The assistant budget limit was reached. Contact your administrator.' : '助手预算已达上限，请联系管理员。';
    case 'insufficient_credits':
      return en ? 'Not enough Credits for this run. Contact your administrator.' : '可用额度不足以启动本次运行，请联系管理员。';
    case 'quota_exceeded':
      return en ? 'The plan capacity was exceeded. Contact your administrator.' : '本次操作超出套餐容量，请联系管理员。';
    case 'agent_credits_exhausted':
      return en ? 'Local 24h quota exhausted. Try again later.' : '本地助手近 24 小时业务额度已用尽，请稍后重试。';
    case 'model_not_allowed':
      return en ? 'Your plan does not allow this model. Contact your administrator.' : '当前套餐不支持此模型，请联系管理员。';
    case 'plugin_disabled':
      return en ? 'This plugin is disabled for your tenant.' : '当前租户未开通该插件。';
    case 'pricing_rule_not_found':
      return en ? 'Pricing is not configured. Contact your administrator.' : '尚未配置计费规则，请联系管理员。';
    case 'payment_required':
      return en ? 'Check your plan and budget with your administrator.' : '请联系管理员核对套餐和预算。';
    case 'agent_concurrency_limit':
    case 'concurrency_limit_exceeded':
    case 'queue_full':
    case 'user_concurrency_limit':
      if (typeof delay === 'number' && Number.isSafeInteger(delay) && delay > 0) {
        return en ? `Concurrency limit reached. Try again in ${delay}s.` : `并发已满，请在 ${delay} 秒后重试。`;
      }
      return en ? 'Concurrency limit reached. Try again later.' : '并发已满，请稍后重试。';
  }
  if (status === 402) return en ? 'Check your plan and budget with your administrator.' : '请联系管理员核对套餐和预算。';
}
