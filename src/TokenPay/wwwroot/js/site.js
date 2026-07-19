(function () {
    'use strict';

    window.PayToast = function (message, type) {
        var container = document.getElementById('payToastContainer');
        if (!container) {
            container = document.createElement('div');
            container.id = 'payToastContainer';
            container.className = 'pay-toast-container';
            document.body.appendChild(container);
        }
        var toast = document.createElement('div');
        toast.className = 'pay-toast' + (type ? ' ' + type : '');
        toast.textContent = message;
        container.appendChild(toast);
        requestAnimationFrame(function () {
            toast.classList.add('show');
        });
        setTimeout(function () {
            toast.classList.remove('show');
            setTimeout(function () {
                if (toast.parentNode) toast.parentNode.removeChild(toast);
            }, 250);
        }, 1800);
    };

    // 兼容不同浏览器/环境（HTTP/WebView/iOS Safari）的复制方案
    function legacyCopy(text) {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.setAttribute('aria-hidden', 'true');
        ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;outline:0;boxShadow:none;background:transparent;opacity:0;pointer-events:none;';
        document.body.appendChild(ta);

        var prevRange = null;
        var sel = document.getSelection && document.getSelection();
        if (sel && sel.rangeCount > 0) {
            prevRange = sel.getRangeAt(0);
        }

        var ok = false;
        try {
            ta.focus({ preventScroll: true });
            ta.select();
            if (ta.setSelectionRange) {
                ta.setSelectionRange(0, ta.value.length); // iOS
            }
            ok = document.execCommand('copy');
        } catch (e) {
            ok = false;
        }
        document.body.removeChild(ta);
        if (prevRange && sel) {
            try {
                sel.removeAllRanges();
                sel.addRange(prevRange);
            } catch (e) { /* ignore */ }
        }
        return ok;
    }

    function copyText(text) {
        text = (text == null ? '' : String(text)).replace(/^\s+|\s+$/g, '');
        if (!text) return Promise.resolve(false);

        if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
            return navigator.clipboard.writeText(text)
                .then(function () { return true; })
                .catch(function () { return legacyCopy(text); });
        }
        return Promise.resolve(legacyCopy(text));
    }

    window.PayCopy = copyText;

    function getTargetText(btn) {
        var text = btn.getAttribute('data-clipboard-text');
        if (text) return text;
        var sel = btn.getAttribute('data-clipboard-target');
        if (sel) {
            var el = document.querySelector(sel);
            if (el) {
                if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return el.value;
                return el.textContent || el.innerText || '';
            }
        }
        return '';
    }

    document.addEventListener('click', function (evt) {
        var target = evt.target;
        if (!target || !target.closest) return;
        var btn = target.closest('[data-clipboard-text],[data-clipboard-target]');
        if (!btn) return;
        evt.preventDefault();
        var text = getTargetText(btn);
        var copiedLabel = (window.PayI18n && window.PayI18n.copied) || '已复制到剪贴板';
        var failedLabel = (window.PayI18n && window.PayI18n.copyFailed) || '复制失败，请长按内容手动复制';
        copyText(text).then(function (ok) {
            if (ok) {
                window.PayToast(copiedLabel, 'success');
            } else {
                window.PayToast(failedLabel, 'error');
                try {
                    window.prompt(failedLabel, text);
                } catch (e) { /* ignore */ }
            }
        });
    }, false);

    console.log('%cTokenPay', 'color:#6366f1;font-size:20px;font-weight:700;');
    console.log('https://github.com/gunzi-666/TokenPay');
})();
