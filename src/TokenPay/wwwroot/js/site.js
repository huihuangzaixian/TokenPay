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
            }, 220);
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

    var CHECK_ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';

    function flashCopyIcon(triggerEl) {
        var iconBtn = triggerEl.classList.contains('pay-copy-icon')
            ? triggerEl
            : triggerEl.querySelector('.pay-copy-icon');
        if (!iconBtn) {
            var parent = triggerEl.parentElement;
            if (parent) iconBtn = parent.querySelector('.pay-copy-icon');
        }
        if (!iconBtn) return;
        if (!iconBtn.dataset.origHtml) {
            iconBtn.dataset.origHtml = iconBtn.innerHTML;
        }
        iconBtn.innerHTML = CHECK_ICON_SVG;
        iconBtn.classList.add('copied');
        clearTimeout(iconBtn._copyResetTimer);
        iconBtn._copyResetTimer = setTimeout(function () {
            if (iconBtn.dataset.origHtml) {
                iconBtn.innerHTML = iconBtn.dataset.origHtml;
            }
            iconBtn.classList.remove('copied');
        }, 1400);
    }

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
                flashCopyIcon(btn);
                window.PayToast(copiedLabel, 'success');
            } else {
                window.PayToast(failedLabel, 'error');
                try {
                    window.prompt(failedLabel, text);
                } catch (e) { /* ignore */ }
            }
        });
    }, false);

    // Keyboard accessibility for clickable address card
    document.addEventListener('keydown', function (evt) {
        if (evt.key !== 'Enter' && evt.key !== ' ') return;
        var el = evt.target;
        if (el && el.getAttribute && el.getAttribute('role') === 'button' && el.hasAttribute('data-clipboard-text')) {
            evt.preventDefault();
            el.click();
        }
    }, false);

    // Highlight prefix & suffix of receiving address for fast visual verification
    function highlightAddresses() {
        var nodes = document.querySelectorAll('.pay-address-text[data-raw-address]');
        for (var i = 0; i < nodes.length; i++) {
            var el = nodes[i];
            var addr = (el.getAttribute('data-raw-address') || '').trim();
            if (!addr || addr.length <= 12) continue;
            var headLen = addr.indexOf('0x') === 0 ? 6 : 4;
            var tailLen = 6;
            if (addr.length <= headLen + tailLen) continue;
            var head = addr.slice(0, headLen);
            var mid = addr.slice(headLen, addr.length - tailLen);
            var tail = addr.slice(addr.length - tailLen);
            el.textContent = '';
            var s1 = document.createElement('span');
            s1.className = 'addr-edge';
            s1.textContent = head;
            var s2 = document.createElement('span');
            s2.className = 'addr-mid';
            s2.textContent = mid;
            var s3 = document.createElement('span');
            s3.className = 'addr-edge';
            s3.textContent = tail;
            el.appendChild(s1);
            el.appendChild(s2);
            el.appendChild(s3);
        }
    }

    // Inline chain icons for the network chip (no external CDN)
    var CHAIN_SVGS = {
        TRON: '<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><circle cx="20" cy="20" r="19" fill="#EF0027"/><path d="M10.4 11.2l19.3 3.5-8.9 16.5-10.4-20zm2.8 2.2l6.9 13.1 1.6-9.5-8.5-3.6zm10.4 3.9l-1.4 8.5 5.6-10.3-4.2 1.8zm-9.4-4.7l8.5 3.6 4.4-1.9-12.9-1.7z" fill="#fff"/></svg>',
        ETH: '<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><circle cx="20" cy="20" r="19" fill="#627EEA"/><path d="M20 7.5v9.2l7.8 3.5L20 7.5z" fill="#fff" fill-opacity=".65"/><path d="M20 7.5l-7.8 12.7 7.8-3.5V7.5z" fill="#fff"/><path d="M20 26.2v6.3l7.8-10.8L20 26.2z" fill="#fff" fill-opacity=".65"/><path d="M20 32.5v-6.3l-7.8-4.5L20 32.5z" fill="#fff"/><path d="M20 24.7l7.8-4.5-7.8-3.5v8z" fill="#fff" fill-opacity=".25"/><path d="M12.2 20.2l7.8 4.5v-8l-7.8 3.5z" fill="#fff" fill-opacity=".6"/></svg>',
        BSC: '<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><circle cx="20" cy="20" r="19" fill="#F0B90B"/><path d="M15.6 18.2L20 13.8l4.4 4.4 2.6-2.6L20 8.6l-7 7 2.6 2.6zm-7 1.8l2.6-2.6 2.6 2.6-2.6 2.6L8.6 20zm7 1.8L20 26.2l4.4-4.4 2.6 2.6-7 7-7-7 2.6-2.6zm13.2-1.8l2.6-2.6 2.6 2.6-2.6 2.6-2.6-2.6zM22.6 20L20 17.4 17.4 20 20 22.6 22.6 20z" fill="#fff"/></svg>',
        POLYGON: '<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><circle cx="20" cy="20" r="19" fill="#8247E5"/><path d="M25.2 16.4c-.4-.2-.9-.2-1.3 0l-3 1.7-2 1.2-3 1.7c-.4.2-.9.2-1.3 0l-2.3-1.4c-.4-.2-.6-.6-.6-1.1v-2.7c0-.5.2-.9.6-1.1l2.3-1.3c.4-.2.9-.2 1.3 0l2.3 1.3c.4.2.6.6.6 1.1v1.7l2-1.2v-1.7c0-.5-.2-.9-.6-1.1l-4.3-2.5c-.4-.2-.9-.2-1.3 0l-4.4 2.5c-.4.2-.6.7-.6 1.1v5c0 .5.2.9.6 1.1l4.4 2.5c.4.2.9.2 1.3 0l3-1.7 2-1.2 3-1.7c.4-.2.9-.2 1.3 0l2.3 1.3c.4.2.6.6.6 1.1v2.7c0 .5-.2.9-.6 1.1l-2.3 1.3c-.4.2-.9.2-1.3 0l-2.3-1.3c-.4-.2-.6-.6-.6-1.1v-1.7l-2 1.2v1.7c0 .5.2.9.6 1.1l4.4 2.5c.4.2.9.2 1.3 0l4.4-2.5c.4-.2.6-.6.6-1.1v-5c0-.5-.2-.9-.6-1.1l-4.5-2.5z" fill="#fff"/></svg>',
        ARBITRUM: '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="11.5" fill="#213147"/><path d="M13.5 7.5l3.6 8.3-1.7 1-2.6-6-1.4 3.1h2.1l-.8 1.8H8.3l3.6-8.2h1.6z" fill="#28A0F0"/></svg>',
        OPTIMISM: '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="11.5" fill="#FF0420"/><circle cx="8.8" cy="12" r="2.8" fill="none" stroke="#fff" stroke-width="1.8"/><path d="M13.6 14.8V9.2h2c1.1 0 1.9.7 1.9 1.7s-.8 1.7-1.9 1.7h-2" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    };

    function chainKeyOf(name) {
        var n = (name || '').toUpperCase();
        if (n.indexOf('TRON') !== -1 || n.indexOf('TRX') !== -1) return 'TRON';
        if (n.indexOf('BSC') !== -1 || n.indexOf('BNB') !== -1 || n.indexOf('BINANCE') !== -1) return 'BSC';
        if (n.indexOf('POLYGON') !== -1 || n.indexOf('MATIC') !== -1) return 'POLYGON';
        if (n.indexOf('ARB') !== -1) return 'ARBITRUM';
        if (n.indexOf('OPT') !== -1 || n === 'OP') return 'OPTIMISM';
        if (n.indexOf('ETH') !== -1) return 'ETH';
        return '';
    }

    function renderChainIcons() {
        var nodes = document.querySelectorAll('.pay-chain-icon[data-chain]');
        for (var i = 0; i < nodes.length; i++) {
            var el = nodes[i];
            var name = el.getAttribute('data-chain') || '';
            var key = chainKeyOf(name);
            if (key && CHAIN_SVGS[key]) {
                el.innerHTML = CHAIN_SVGS[key];
            } else {
                var letter = (name.replace(/[^A-Za-z0-9]/g, '').charAt(0) || '?').toUpperCase();
                el.innerHTML = '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="11.5" fill="#94a3b8"/>'
                    + '<text x="12" y="16" text-anchor="middle" fill="#fff" font-size="11" font-weight="700" font-family="sans-serif">' + letter + '</text></svg>';
            }
        }
    }

    // Live SVG rounded-rect countdown progress border
    window.PayInitTimerBorder = function (timerEl) {
        if (!timerEl) return { setProgress: function () {} };
        var svg = timerEl.querySelector('.pay-timer-svg');
        var track = timerEl.querySelector('.pay-timer-track');
        var prog = timerEl.querySelector('.pay-timer-progress');
        if (!svg || !track || !prog) return { setProgress: function () {} };

        var perimeter = 0;
        var currentRatio = 1;

        function buildPath(w, h, r) {
            var inset = 1;
            var x0 = inset;
            var y0 = inset;
            var x1 = Math.max(inset + 2, w - inset);
            var y1 = Math.max(inset + 2, h - inset);
            var rr = Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2);
            // Start at top-left after corner, trace clockwise around the rounded rect
            return [
                'M', (x0 + rr).toFixed(2), y0.toFixed(2),
                'H', (x1 - rr).toFixed(2),
                'A', rr.toFixed(2), rr.toFixed(2), '0 0 1', x1.toFixed(2), (y0 + rr).toFixed(2),
                'V', (y1 - rr).toFixed(2),
                'A', rr.toFixed(2), rr.toFixed(2), '0 0 1', (x1 - rr).toFixed(2), y1.toFixed(2),
                'H', (x0 + rr).toFixed(2),
                'A', rr.toFixed(2), rr.toFixed(2), '0 0 1', x0.toFixed(2), (y1 - rr).toFixed(2),
                'V', (y0 + rr).toFixed(2),
                'A', rr.toFixed(2), rr.toFixed(2), '0 0 1', (x0 + rr).toFixed(2), y0.toFixed(2)
            ].join(' ');
        }

        function layout() {
            var rect = timerEl.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            var w = rect.width;
            var h = rect.height;
            svg.setAttribute('viewBox', '0 0 ' + w.toFixed(2) + ' ' + h.toFixed(2));
            var d = buildPath(w, h, 8);
            track.setAttribute('d', d);
            prog.setAttribute('d', d);
            try {
                perimeter = prog.getTotalLength();
            } catch (e) {
                perimeter = 2 * (w + h);
            }
            prog.style.strokeDasharray = perimeter.toFixed(2);
            applyRatio(currentRatio);
        }

        function applyRatio(ratio) {
            currentRatio = Math.max(0, Math.min(1, ratio));
            if (perimeter > 0) {
                prog.style.strokeDashoffset = (perimeter * (1 - currentRatio)).toFixed(2);
            }
        }

        layout();
        if (window.ResizeObserver) {
            new ResizeObserver(layout).observe(timerEl);
        } else {
            window.addEventListener('resize', layout);
        }

        return {
            setProgress: applyRatio,
            relayout: layout
        };
    };

    function init() {
        highlightAddresses();
        renderChainIcons();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
