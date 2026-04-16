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

    if (typeof ClipboardJS !== 'undefined') {
        var clipboard = new ClipboardJS('.btn, .copy-btn');
        clipboard.on('success', function (e) {
            var copyLabel = (window.PayI18n && window.PayI18n.copied) || '已复制到剪贴板';
            window.PayToast(copyLabel, 'success');
            e.clearSelection();
        });
        clipboard.on('error', function () {
            var errLabel = (window.PayI18n && window.PayI18n.copyFailed) || '复制失败，请手动复制';
            window.PayToast(errLabel, 'error');
        });
    }

    console.log('%cTokenPay', 'color:#6366f1;font-size:20px;font-weight:700;');
    console.log('https://github.com/gunzi-666/TokenPay');
})();
