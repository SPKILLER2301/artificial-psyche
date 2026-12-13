'use strict';

const byId = id => document.getElementById(id);
const input = byId('input');
const side = byId('side');
const mobile = matchMedia('(max-width:850px)');
const labels = {
  joy: 'Niềm vui', calm: 'Bình yên', curiosity: 'Tò mò',
  concern: 'Lo lắng', surprise: 'Bất ngờ'
};
let state;
let busy = false;

function showSide(open) {
  side.hidden = !open;
  byId('toggle').setAttribute('aria-expanded', String(open));
  const overlay = mobile.matches && open;
  byId('scrim').hidden = !overlay;
  document.querySelector('main').inert = overlay;
  document.querySelector('header').inert = overlay;
  if (overlay) byId('close').focus();
}
function closeSide() {
  showSide(false);
  byId('toggle').focus();
}
showSide(!mobile.matches);
mobile.addEventListener('change', () => showSide(!mobile.matches));
byId('toggle').onclick = () => showSide(side.hidden);
byId('close').onclick = byId('scrim').onclick = closeSide;
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !side.hidden) closeSide();
});

function controls() {
  const locked = busy || !state;
  byId('submit').disabled = locked || !input.value.trim();
  byId('clear').disabled = locked || !state.messages.length;
  byId('add').disabled = locked;
  byId('save').disabled = locked || !byId('memory').value.trim();
  byId('memory').readOnly = input.readOnly = busy;
  document.querySelectorAll('#memories button,.suggestions button').forEach(button => {
    button.disabled = locked;
  });
}

function node(tag, text) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  return element;
}
function renderMessages() {
  byId('welcome').hidden = state.messages.length !== 0;
  const messages = state.messages.map(({role, content}) => {
    const article = node('article');
    const assistant = role === 'assistant';
    article.className = assistant ? 'assistant' : 'user';
    article.setAttribute('aria-label', assistant ? 'Mây' : 'Bạn');
    if (assistant) article.append(node('strong', 'Mây'));
    article.append(node('p', content));
    return article;
  });
  byId('messages').replaceChildren(...messages);
}
function render() {
  byId('model').textContent = byId('side-model').textContent = state.model;
  const methods = { rules: 'Quy tắc cục bộ', ollama: 'Ollama', jev: 'Jev' };
  byId('method').textContent = 'Mô phỏng cảm xúc · ' + methods[state.provider];
  byId('privacy').textContent = state.provider === 'jev'
    ? 'Jev gửi tin nhắn hiện tại tới TypeSafe.'
    : 'Trò chuyện trên thiết bị này';
  byId('levels').replaceChildren(...Object.entries(labels).map(([key, text]) => {
    const label = node('label', text);
    const meter = node('meter');
    meter.className = key;
    meter.value = state.emotions[key];
    label.append(node('span', Math.round(meter.value * 100) + '%'), meter);
    return label;
  }));
  byId('memories').replaceChildren(...state.memories.map(({id, text}) => {
    const item = node('li', text);
    const remove = node('button', '×');
    remove.setAttribute('aria-label', 'Xóa ký ức ' + text);
    remove.onclick = () => {
      if (confirm('Xóa ký ức này?\n' + text)) request('forget', {id});
    };
    item.append(remove);
    return item;
  }));
  byId('notice').textContent = state.notice || '';
}
function scrollEnd() {
  const history = byId('history');
  history.scrollTop = history.scrollHeight;
}

async function request(action, data) {
  if (busy) return;
  busy = true;
  controls();
  const chat = action === 'chat';
  const notes = action === 'remember' || action === 'forget';
  byId('error').textContent = byId('side-error').textContent = '';
  byId('notice').textContent = '';
  if (chat) {
    byId('welcome').hidden = true;
    const pending = node('article');
    pending.className = 'user';
    pending.id = 'pending';
    pending.append(node('p', data.text));
    byId('messages').append(pending);
    input.value = '';
    byId('thinking').hidden = false;
    scrollEnd();
  }
  try {
    const response = await fetch('/api/' + action, data && {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify(data)
    });
    const result = await response.json();
    if (!response.ok) {
      byId(notes ? 'side-error' : 'error').textContent = result.error || 'Có lỗi xảy ra. Bạn thử lại nhé.';
      return;
    }
    state = result;
    if (chat) input.value = '';
    if (action === 'remember') {
      byId('memory').value = '';
      showEditor(false);
    }
    render();
    renderMessages();
  } catch {
    byId(notes ? 'side-error' : 'error').textContent = 'Không kết nối được với ứng dụng. Hãy kiểm tra máy chủ và tải lại trang.';
  } finally {
    if (chat && byId('pending')) {
      byId('pending').remove();
      input.value = data.text;
    }
    busy = false;
    byId('thinking').hidden = true;
    if (!state || !state.messages.length) byId('welcome').hidden = false;
    controls();
    if (chat && !mobile.matches) input.focus();
    if (!notes && state?.messages.length) scrollEnd();
  }
}

function showEditor(open) {
  byId('remember').hidden = !open;
  byId('add').setAttribute('aria-expanded', String(open));
  byId('add').setAttribute('aria-label', open ? 'Đóng trình soạn ký ức' : 'Thêm ký ức');
  byId('add').querySelector('use').setAttribute('href', open ? '#x' : '#plus');
  if (open) byId('memory').focus();
}
byId('add').onclick = () => showEditor(byId('remember').hidden);
byId('memory').oninput = input.oninput = controls;
byId('remember').onsubmit = event => {
  event.preventDefault();
  const text = byId('memory').value.trim();
  if (text) request('remember', {text});
};
byId('clear').onclick = () => {
  if (confirm('Xóa toàn bộ trò chuyện và đặt lại cảm xúc của Mây? Ký ức bạn đã lưu vẫn được giữ lại.')) {
    request('clear', {});
  }
};
document.querySelectorAll('[data-prompt]').forEach(button => {
  button.onclick = () => {
    input.value = button.dataset.prompt;
    input.focus();
    controls();
  };
});
input.onkeydown = event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    if (!byId('submit').disabled) byId('chat').requestSubmit();
  }
};
byId('chat').onsubmit = event => {
  event.preventDefault();
  const text = input.value.trim();
  if (state && text) request('chat', {text, provider: state.provider});
};
request('state');
