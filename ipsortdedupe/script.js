function adjustHeight(element) {
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
}

// State
let currentDelimiter = '; ';
let currentList = [];

// Extract IPv4 and CIDR from arbitrary text
const IPV4_CIDR_RE = /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\/(?:3[0-2]|[12]?\d))?\b/g;

function normaliseIp(ip) {
    const [addr, mask] = ip.split('/');
    const octets = addr.split('.').map(o => String(Number(o)));
    return mask ? `${octets.join('.')}/${parseInt(mask, 10)}` : octets.join('.');
}

function parseKey(ip) {
    const [addr, maskStr] = ip.split('/');
    const octets = addr.split('.').map(n => Number(n));
    const hasMask = maskStr !== undefined;
    const mask = hasMask ? parseInt(maskStr, 10) : 32;
    return { octets, hasMask, mask };
}

function compareIps(a, b) {
    const ka = parseKey(a);
    const kb = parseKey(b);
    for (let i = 0; i < 4; i++) {
        if (ka.octets[i] !== kb.octets[i]) return ka.octets[i] - kb.octets[i];
    }
    // CIDR before hosts
    if (ka.hasMask !== kb.hasMask) return ka.hasMask ? -1 : 1;
    // If both CIDR, sort by prefix length descending (more specific first)
    if (ka.hasMask && kb.hasMask) return kb.mask - ka.mask;
    return 0;
}

function extractAndPrepare(input) {
    const matches = input.match(IPV4_CIDR_RE) || [];
    const normalised = matches.map(normaliseIp);
    // Deduplicate while preserving first occurrence order
    const seen = new Set();
    const unique = [];
    for (const ip of normalised) {
        if (!seen.has(ip)) {
            seen.add(ip);
            unique.push(ip);
        }
    }
    unique.sort(compareIps);
    return unique;
}

function renderOutput() {
    const outputEl = document.getElementById('output');
    const delim = currentDelimiter === 'newline' ? '\n' : currentDelimiter;
    outputEl.textContent = currentList.join(delim);
}

function copyToClipboard() {
    const delim = currentDelimiter === 'newline' ? '\n' : currentDelimiter;
    const text = currentList.join(delim);
    const btn = document.getElementById('copyButton');
    const original = btn.textContent;

    const handleSuccess = () => {
        btn.textContent = 'Copied';
        setTimeout(() => { btn.textContent = original; }, 1200);
    };

    const handleFailure = () => {
        btn.textContent = 'Copy failed';
        setTimeout(() => { btn.textContent = original; }, 1500);
    };

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).then(handleSuccess).catch(handleFailure);
        return;
    }

    // Fallback for older browsers / non-secure contexts.
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);

    const selection = document.getSelection();
    const selectedRange = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;

    textarea.select();

    try {
        const successful = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (selectedRange && selection) {
            selection.removeAllRanges();
            selection.addRange(selectedRange);
        }
        if (successful) {
            handleSuccess();
        } else {
            handleFailure();
        }
    } catch (err) {
        document.body.removeChild(textarea);
        if (selectedRange && selection) {
            selection.removeAllRanges();
            selection.addRange(selectedRange);
        }
        handleFailure();
    }
}

function clearInput() {
    const inputBox = document.getElementById('inputBox');
    inputBox.value = '';
    currentList = [];
    renderOutput();
    adjustHeight(inputBox);
}

function setDelimiter(delimiter) {
    currentDelimiter = delimiter;
    renderOutput();
}

function sortIPs() {
    const input = document.getElementById('inputBox').value;
    currentList = extractAndPrepare(input);
    renderOutput();
}

document.addEventListener('DOMContentLoaded', () => {
    const inputBox = document.getElementById('inputBox');
    inputBox.addEventListener('input', sortIPs);
    adjustHeight(inputBox);
    sortIPs();

    document.querySelectorAll('.delimiter-button').forEach(button => {
        button.addEventListener('click', () => {
            const val = button.getAttribute('data-delimiter');
            setDelimiter(val);
        });
    });
});
