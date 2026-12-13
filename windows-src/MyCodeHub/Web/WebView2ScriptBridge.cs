namespace MyCodeHub.Web;

/// <summary>
/// Pre-injected MutationObserver + DOM helper for WebView2 tabs.
/// Supports React _valueTracker bypass, Garena 3-box split inputs, multi-language Confirm detection
/// (English / French / Arabic), and zero-overhead window.__fastRedeem(code).
/// </summary>
public static class WebView2ScriptBridge
{
    public const string FastRedeemBootstrapScript = @"
(() => {
  if (window.__mchInstalled) return;
  window.__mchInstalled = true;

  const nativeValueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  const CONFIRM_EXACT = new Set(['confirm', 'confirmer', 'تأكيد']);
  const CONFIRM_REGEX = /(confirm|confirmer|تأكيد)/i;
  const INPUT_HINT_REGEX = /(redeem|code|serial|voucher|gift|pin|key|changer)/i;

  function isVisibleEnabled(el) {
    if (!el) return false;
    if (el.disabled || el.getAttribute('aria-disabled') === 'true' || el.classList?.contains('disabled')) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity || '1') === 0) return false;
    const rect = el.getBoundingClientRect();
    return rect.width >= 8 && rect.height >= 8;
  }

  function setReactInputValue(input, val) {
    input.focus();
    const lastValue = input.value;
    nativeValueSetter.call(input, val);
    const tracker = input._valueTracker;
    if (tracker) tracker.setValue(lastValue);
    input.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: val.slice(-1) || 'a' }));
    try {
      input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: val }));
    } catch {
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    input.dispatchEvent(new Event('change', { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }));
    input.blur();
  }

  function findRedeemInputs() {
    const all = Array.from(document.querySelectorAll('input'))
      .filter(el => {
        const t = (el.type || 'text').toLowerCase();
        return (t === 'text' || t === 'tel' || t === 'number' || t === 'search') && isVisibleEnabled(el);
      });
    return all;
  }

  function findConfirmButton() {
    const primary = Array.from(document.querySelectorAll('button, [role=""button""], input[type=""submit""], input[type=""button""], a'));
    const custom = Array.from(document.querySelectorAll('div, span, p, label')).filter(el => (el.innerText || '').trim().length <= 28);
    const candidates = [...primary, ...custom].filter(isVisibleEnabled);

    for (const el of candidates) {
      const label = (el.innerText || el.textContent || el.value || el.getAttribute('aria-label') || '').trim().toLowerCase();
      if (CONFIRM_EXACT.has(label)) return el;
    }
    for (const el of candidates) {
      const label = (el.innerText || el.textContent || el.value || el.getAttribute('aria-label') || '').trim();
      const cls = String(el.className || '');
      if (CONFIRM_REGEX.test(label) || /confirm/i.test(cls)) return el;
    }
    return null;
  }

  function dispatchFullClick(node) {
    const wrapper = node.closest('button, [role=""button""], a, [class*=""confirm""], [class*=""btn""]') || node;
    const targets = wrapper !== node ? [node, wrapper] : [node];
    for (const t of targets) {
      for (const evt of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) {
        t.dispatchEvent(new MouseEvent(evt, { bubbles: true, cancelable: true, view: window }));
      }
      t.click();
    }
  }

  window.__fastRedeem = function(code, retryDelaysMs) {
    const clean = String(code || '').trim();
    if (!clean) return false;

    const inputs = findRedeemInputs();
    if (inputs.length === 0) return false;

    const split4 = inputs.filter(i => i.maxLength === 4);
    if (clean.length === 12 && (split4.length === 3 || (inputs.length === 3 && /reward\.ff/i.test(location.hostname)))) {
      const boxes = split4.length === 3 ? split4 : inputs;
      setReactInputValue(boxes[0], clean.slice(0, 4));
      setReactInputValue(boxes[1], clean.slice(4, 8));
      setReactInputValue(boxes[2], clean.slice(8, 12));
    } else {
      const preferred = inputs.find(i => INPUT_HINT_REGEX.test(`${i.name} ${i.id} ${i.placeholder} ${i.className}`)) || inputs[0];
      setReactInputValue(preferred, clean);
    }

    // Move focus off input to trigger page validation
    document.body?.click?.();

    const tryConfirm = () => {
      const btn = findConfirmButton();
      if (!btn) return false;
      dispatchFullClick(btn);
      window.chrome?.webview?.postMessage?.(JSON.stringify({ type: 'confirmed', code: clean, url: location.href }));
      return true;
    };

    if (!tryConfirm() && Array.isArray(retryDelaysMs)) {
      for (const ms of retryDelaysMs) {
        setTimeout(tryConfirm, ms);
      }
    }
    return true;
  };
})();
";
}
