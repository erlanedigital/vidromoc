/* Painel Administrativo Blindado — Vidromoc
 * Edita exclusivamente fotos, vídeos e legendas em localStorage sem alterar layout/CSS.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'vidromoc_cms_overrides_v1';
  var PASS_KEY = 'vidromoc_admin_pass_v1';
  var LOCK_KEY = 'vidromoc_admin_lock_v1';
  var DEFAULT_PASS = 'vidromoc2026';
  var MASTER_KEY = 'VIDROMOC-MASTER-2026';
  var OFFICIAL_PHONE = '3832131984';

  if (!localStorage.getItem(PASS_KEY)) {
    localStorage.setItem(PASS_KEY, DEFAULT_PASS);
  }

  function sanitizeUrl(url) {
    if (typeof url !== 'string') return '';
    var trimmed = url.trim();
    if (!trimmed) return '';
    if (
      trimmed.indexOf('assets/') === 0 ||
      trimmed.indexOf('data:image/') === 0 ||
      trimmed.indexOf('data:video/') === 0
    ) {
      return trimmed;
    }
    var driveMatch = trimmed.match(/drive\.google\.com\/file\/d\/([^/]+)/i);
    if (driveMatch && driveMatch[1]) {
      return 'https://drive.google.com/uc?export=view&id=' + driveMatch[1];
    }
    if (/dropbox\.com/i.test(trimmed)) {
      return trimmed.replace(/dl=0/g, 'raw=1');
    }
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return '';
  }

  function isVideoUrl(url) {
    if (!url) return false;
    return url.indexOf('data:video/') === 0 || /\.(mp4|webm|mov)(\?.*)?$/i.test(url);
  }

  function loadOverrides() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveOverrides(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      alert('O arquivo enviado excedeu o espaço de armazenamento do navegador. Use uma imagem menor ou um link do Google Drive / URL.');
      return false;
    }
  }

  function compressImageToWebP(file, cb) {
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var maxW = 1400;
        var w = img.width;
        var h = img.height;
        if (w > maxW) {
          h = Math.round((h * maxW) / w);
          w = maxW;
        }
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        cb(canvas.toDataURL('image/webp', 0.82));
      };
      img.onerror = function () {
        cb(reader.result);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function readMediaFile(file, cb) {
    if (!file) return;
    if (file.type && file.type.indexOf('image/') === 0) {
      compressImageToWebP(file, cb);
    } else {
      var reader = new FileReader();
      reader.onload = function () {
        cb(reader.result);
      };
      reader.readAsDataURL(file);
    }
  }

  function setMediaInContainer(container, newUrl, className) {
    if (!container || !newUrl) return;
    var safe = sanitizeUrl(newUrl);
    if (!safe) return;
    var currentVideo = container.querySelector('video');
    var currentImg = container.querySelector('img');

    if (isVideoUrl(safe)) {
      if (currentVideo) {
        currentVideo.src = safe;
        currentVideo.load();
        currentVideo.play().catch(function () {});
      } else {
        var v = document.createElement('video');
        v.muted = true;
        v.loop = true;
        v.autoplay = true;
        v.playsInline = true;
        v.src = safe;
        if (className) v.className = className;
        if (currentImg) {
          currentImg.replaceWith(v);
        } else {
          container.prepend(v);
        }
      }
    } else {
      if (currentImg) {
        currentImg.src = safe;
      } else {
        var img = document.createElement('img');
        img.src = safe;
        img.loading = 'lazy';
        if (className) img.className = className;
        if (currentVideo) {
          currentVideo.replaceWith(img);
        } else {
          container.prepend(img);
        }
      }
    }
  }

  function getMediaUrl(container) {
    if (!container) return '';
    var v = container.querySelector('video');
    if (v) return v.getAttribute('src') || v.getAttribute('poster') || '';
    var img = container.querySelector('img');
    return img ? img.getAttribute('src') || '' : '';
  }

  // --- Apply saved overrides to DOM without altering structure ---
  function applyOverrides() {
    var data = loadOverrides();
    if (!data || typeof data !== 'object') return;

    // 1. Hero
    if (data.hero) {
      var heroVideos = document.querySelectorAll('[data-hero-video]');
      if (Array.isArray(data.hero.videos)) {
        data.hero.videos.forEach(function (url, idx) {
          if (url && heroVideos[idx]) {
            var safe = sanitizeUrl(url);
            if (safe) {
              heroVideos[idx].src = safe;
              heroVideos[idx].load();
            }
          }
        });
      }
      var heroSub = document.querySelector('.hero-content p');
      if (data.hero.subtitle && heroSub) heroSub.textContent = data.hero.subtitle;
    }

    // 2. Scenes (#stage [data-scene])
    if (Array.isArray(data.scenes)) {
      var scenes = document.querySelectorAll('#stage [data-scene]');
      data.scenes.forEach(function (item, idx) {
        var el = scenes[idx];
        if (!el || !item) return;
        var h3 = el.querySelector('h3');
        var p = el.querySelector('p');
        if (item.title && h3) h3.textContent = item.title;
        if (item.subtitle && p) p.textContent = item.subtitle;
        if (item.media) setMediaInContainer(el, item.media, 'scene-img');
      });
    }

    // 3. Linha Suprema
    if (data.suprema) {
      var supMedia = document.querySelector('.suprema-media');
      if (data.suprema.media && supMedia) setMediaInContainer(supMedia, data.suprema.media, '');
      var supTag = document.querySelector('.suprema-tag');
      if (data.suprema.tag && supTag) supTag.textContent = data.suprema.tag;
      var supTitle = document.querySelector('.suprema-card h3');
      if (data.suprema.title && supTitle) supTitle.textContent = data.suprema.title;
      var supLead = document.querySelector('#linha-suprema .sec-lead');
      if (data.suprema.lead && supLead) supLead.textContent = data.suprema.lead;
    }

    // 4. Serviços
    if (Array.isArray(data.services)) {
      var svcCards = document.querySelectorAll('#servicos .svc-card');
      data.services.forEach(function (item, idx) {
        var card = svcCards[idx];
        if (!card || !item) return;
        var h3 = card.querySelector('h3');
        var p = card.querySelector('p');
        var box = card.querySelector('.svc-media');
        if (item.title && h3) h3.textContent = item.title;
        if (item.desc && p) p.textContent = item.desc;
        if (item.media && box) setMediaInContainer(box, item.media, '');
      });
    }

    // 5. Projetos
    if (Array.isArray(data.projects)) {
      var projCards = document.querySelectorAll('#projetos .g-item');
      data.projects.forEach(function (item, idx) {
        var fig = projCards[idx];
        if (!fig || !item) return;
        var b = fig.querySelector('figcaption b');
        var span = fig.querySelector('figcaption span');
        if (item.title && b) b.textContent = item.title;
        if (item.subtitle && span) span.textContent = item.subtitle;
        if (item.media) setMediaInContainer(fig, item.media, '');
      });
    }
  }

  // --- Build Admin Modal DOM ---
  function buildAdminModal() {
    var modal = document.createElement('div');
    modal.id = 'vidroAdminModal';
    modal.className = 'adm-modal adm-hidden';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.innerHTML =
      '<div class="adm-dialog">' +
        '<div class="adm-header">' +
          '<div>' +
            '<p class="adm-header-eyebrow">Painel Blindado</p>' +
            '<h3 class="adm-header-title">Vidromoc — Fotos, Vídeos &amp; Legendas</h3>' +
          '</div>' +
          '<button type="button" class="adm-close" id="admCloseBtn" aria-label="Fechar painel">✕</button>' +
        '</div>' +
        '<div id="admLoginView" class="adm-body">' +
          '<form id="admLoginForm" class="adm-auth-box">' +
            '<h4>Acesso Administrativo</h4>' +
            '<p class="adm-auth-sub">Altere fotos, vídeos e legendas mantendo a estrutura do site 100% protegida.</p>' +
            '<input id="admPassInput" class="adm-input" type="password" required placeholder="Digite a senha de acesso" />' +
            '<p id="admLoginMsg" class="adm-msg"></p>' +
            '<button type="submit" class="adm-btn">Entrar no Painel</button>' +
            '<button type="button" id="admToggleRecovery" class="adm-link-btn">Esqueci a senha</button>' +
          '</form>' +
          '<form id="admRecoveryForm" class="adm-auth-box adm-hidden" style="margin-top:16px;padding-top:16px;border-top:1px solid #e5e7eb">' +
            '<h4>Recuperar Acesso</h4>' +
            '<input id="admRecoveryKey" class="adm-input" type="text" required placeholder="Telefone (3832131984) ou Chave Mestra" />' +
            '<input id="admRecoveryNewPass" class="adm-input" type="password" required minlength="6" placeholder="Nova senha (mín. 6 caracteres)" />' +
            '<button type="submit" class="adm-btn adm-btn-gold">Redefinir Senha</button>' +
          '</form>' +
        '</div>' +
        '<div id="admPanelView" class="adm-hidden" style="display:flex;flex-direction:column;flex:1;overflow:hidden">' +
          '<div class="adm-tabs" id="admTabs">' +
            '<button type="button" class="adm-tab active" data-tab="services">Serviços</button>' +
            '<button type="button" class="adm-tab" data-tab="projects">Projetos</button>' +
            '<button type="button" class="adm-tab" data-tab="scenes">O Vidro em Cena</button>' +
            '<button type="button" class="adm-tab" data-tab="suprema">Linha Suprema</button>' +
            '<button type="button" class="adm-tab" data-tab="hero">Capa (Hero)</button>' +
            '<button type="button" class="adm-tab" data-tab="security">Senha</button>' +
            '<button type="button" class="adm-tab adm-tab-logout" id="admLogoutBtn">Sair</button>' +
          '</div>' +
          '<div class="adm-body" id="admTabContent"></div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);
    return modal;
  }

  function createMediaEditor(currentUrl, onUrlChange) {
    var wrap = document.createElement('div');
    wrap.className = 'adm-media-row';

    var previewEl = document.createElement(isVideoUrl(currentUrl) ? 'video' : 'img');
    previewEl.className = 'adm-preview';
    previewEl.src = sanitizeUrl(currentUrl);
    if (previewEl.tagName === 'VIDEO') {
      previewEl.muted = true;
      previewEl.loop = true;
      previewEl.autoplay = true;
      previewEl.playsInline = true;
    }

    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'adm-input';
    input.style.flex = '1';
    input.style.minWidth = '180px';
    input.placeholder = 'Link da foto/vídeo, Google Drive ou Dropbox';
    input.value = currentUrl || '';
    input.addEventListener('input', function () {
      var safe = sanitizeUrl(input.value);
      if (safe) {
        if (isVideoUrl(safe) && previewEl.tagName !== 'VIDEO') {
          var v = document.createElement('video');
          v.className = 'adm-preview';
          v.muted = true;
          v.loop = true;
          v.autoplay = true;
          v.playsInline = true;
          v.src = safe;
          previewEl.replaceWith(v);
          previewEl = v;
        } else if (!isVideoUrl(safe) && previewEl.tagName !== 'IMG') {
          var im = document.createElement('img');
          im.className = 'adm-preview';
          im.src = safe;
          previewEl.replaceWith(im);
          previewEl = im;
        } else {
          previewEl.src = safe;
        }
      }
      onUrlChange(input.value);
    });

    var label = document.createElement('label');
    label.className = 'adm-upload-label';
    label.textContent = '📁 Subir Foto/Vídeo';
    var fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*,video/mp4,video/webm';
    fileInput.style.display = 'none';
    fileInput.addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      readMediaFile(file, function (dataUrl) {
        input.value = dataUrl;
        input.dispatchEvent(new Event('input'));
      });
    });
    label.appendChild(fileInput);

    wrap.appendChild(previewEl);
    wrap.appendChild(input);
    wrap.appendChild(label);
    return wrap;
  }

  function initAdmin() {
    applyOverrides();

    var trigger = document.getElementById('vidroAdminTrigger');
    if (!trigger) return;

    var modal = buildAdminModal();
    var loginView = document.getElementById('admLoginView');
    var panelView = document.getElementById('admPanelView');
    var loginForm = document.getElementById('admLoginForm');
    var recoveryForm = document.getElementById('admRecoveryForm');
    var loginMsg = document.getElementById('admLoginMsg');
    var tabContent = document.getElementById('admTabContent');
    var currentTab = 'services';

    function openModal() {
      modal.classList.remove('adm-hidden');
    }

    function closeModal() {
      modal.classList.add('adm-hidden');
    }

    trigger.addEventListener('click', openModal);
    document.getElementById('admCloseBtn').addEventListener('click', closeModal);
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeModal();
    });

    document.getElementById('admToggleRecovery').addEventListener('click', function () {
      recoveryForm.classList.toggle('adm-hidden');
    });

    loginForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var lockRaw = localStorage.getItem(LOCK_KEY);
      var lock = lockRaw ? JSON.parse(lockRaw) : { count: 0, until: 0 };
      if (Date.now() < lock.until) {
        var mins = Math.ceil((lock.until - Date.now()) / 60000);
        loginMsg.className = 'adm-msg';
        loginMsg.textContent = 'Bloqueado por segurança. Tente em ' + mins + ' min.';
        return;
      }
      var pass = document.getElementById('admPassInput').value;
      var saved = localStorage.getItem(PASS_KEY) || DEFAULT_PASS;
      if (pass === saved) {
        localStorage.removeItem(LOCK_KEY);
        loginMsg.textContent = '';
        loginView.classList.add('adm-hidden');
        panelView.classList.remove('adm-hidden');
        renderTab();
      } else {
        lock.count = (lock.count || 0) + 1;
        loginMsg.className = 'adm-msg';
        if (lock.count >= 5) {
          lock.until = Date.now() + 15 * 60 * 1000;
          loginMsg.textContent = '5 tentativas incorretas. Bloqueado por 15 minutos.';
        } else {
          loginMsg.textContent = 'Senha incorreta. Restam ' + (5 - lock.count) + ' tentativas.';
        }
        localStorage.setItem(LOCK_KEY, JSON.stringify(lock));
      }
    });

    recoveryForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var keyVal = document.getElementById('admRecoveryKey').value.trim();
      var phoneDigits = keyVal.replace(/\D/g, '');
      var newPass = document.getElementById('admRecoveryNewPass').value;
      if (phoneDigits !== OFFICIAL_PHONE && keyVal !== MASTER_KEY) {
        loginMsg.className = 'adm-msg';
        loginMsg.textContent = 'Telefone oficial ou chave mestra inválida.';
        return;
      }
      localStorage.setItem(PASS_KEY, newPass);
      localStorage.removeItem(LOCK_KEY);
      loginMsg.className = 'adm-msg ok';
      loginMsg.textContent = 'Senha redefinida com sucesso!';
      recoveryForm.classList.add('adm-hidden');
    });

    document.getElementById('admLogoutBtn').addEventListener('click', function () {
      panelView.classList.add('adm-hidden');
      loginView.classList.remove('adm-hidden');
      document.getElementById('admPassInput').value = '';
    });

    document.querySelectorAll('#admTabs .adm-tab[data-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentTab = btn.getAttribute('data-tab');
        document.querySelectorAll('#admTabs .adm-tab[data-tab]').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
        renderTab();
      });
    });

    function addFooterSave(onSave) {
      var bar = document.createElement('div');
      bar.className = 'adm-footer-actions';

      var status = document.createElement('span');
      status.className = 'adm-msg ok';

      var resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'adm-btn adm-btn-ghost';
      resetBtn.textContent = 'Restaurar Padrão Original';
      resetBtn.addEventListener('click', function () {
        if (confirm('Deseja restaurar todas as fotos, vídeos e legendas originais do site?')) {
          localStorage.removeItem(STORAGE_KEY);
          location.reload();
        }
      });

      var saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'adm-btn';
      saveBtn.textContent = 'Salvar Alterações';
      saveBtn.addEventListener('click', function () {
        if (onSave()) {
          applyOverrides();
          status.textContent = '✓ Alterações publicadas no navegador!';
          setTimeout(function () { status.textContent = ''; }, 3500);
        }
      });

      bar.appendChild(resetBtn);
      bar.appendChild(status);
      bar.appendChild(saveBtn);
      tabContent.appendChild(bar);
    }

    function renderTab() {
      tabContent.innerHTML = '';
      var data = loadOverrides();

      if (currentTab === 'services') {
        var cards = Array.prototype.slice.call(document.querySelectorAll('#servicos .svc-card'));
        var draft = cards.map(function (c, idx) {
          var saved = (data.services && data.services[idx]) || {};
          return {
            title: saved.title || (c.querySelector('h3') ? c.querySelector('h3').textContent : ''),
            desc: saved.desc || (c.querySelector('p') ? c.querySelector('p').textContent : ''),
            media: saved.media || getMediaUrl(c.querySelector('.svc-media'))
          };
        });
        draft.forEach(function (item, idx) {
          var box = document.createElement('div');
          box.className = 'adm-card';
          box.innerHTML = '<div class="adm-card-head"><span class="adm-card-label">Serviço ' + String(idx + 1).padStart(2, '0') + '</span></div>';
          var tIn = document.createElement('input');
          tIn.className = 'adm-input';
          tIn.value = item.title;
          tIn.placeholder = 'Título do serviço';
          tIn.addEventListener('input', function () { item.title = tIn.value; });

          var dIn = document.createElement('textarea');
          dIn.className = 'adm-textarea';
          dIn.rows = 2;
          dIn.value = item.desc;
          dIn.placeholder = 'Legenda / descrição';
          dIn.addEventListener('input', function () { item.desc = dIn.value; });

          box.appendChild(tIn);
          box.appendChild(dIn);
          box.appendChild(createMediaEditor(item.media, function (u) { item.media = u; }));
          tabContent.appendChild(box);
        });
        addFooterSave(function () {
          data.services = draft;
          return saveOverrides(data);
        });
      } else if (currentTab === 'projects') {
        var figs = Array.prototype.slice.call(document.querySelectorAll('#projetos .g-item'));
        var draftP = figs.map(function (f, idx) {
          var saved = (data.projects && data.projects[idx]) || {};
          return {
            title: saved.title || (f.querySelector('figcaption b') ? f.querySelector('figcaption b').textContent : ''),
            subtitle: saved.subtitle || (f.querySelector('figcaption span') ? f.querySelector('figcaption span').textContent : ''),
            media: saved.media || getMediaUrl(f)
          };
        });
        draftP.forEach(function (item, idx) {
          var box = document.createElement('div');
          box.className = 'adm-card';
          box.innerHTML = '<div class="adm-card-head"><span class="adm-card-label">Projeto ' + String(idx + 1).padStart(2, '0') + '</span></div>';
          var tIn = document.createElement('input');
          tIn.className = 'adm-input';
          tIn.value = item.title;
          tIn.placeholder = 'Título do projeto';
          tIn.addEventListener('input', function () { item.title = tIn.value; });

          var sIn = document.createElement('input');
          sIn.className = 'adm-input';
          sIn.value = item.subtitle;
          sIn.placeholder = 'Legenda do projeto';
          sIn.addEventListener('input', function () { item.subtitle = sIn.value; });

          box.appendChild(tIn);
          box.appendChild(sIn);
          box.appendChild(createMediaEditor(item.media, function (u) { item.media = u; }));
          tabContent.appendChild(box);
        });
        addFooterSave(function () {
          data.projects = draftP;
          return saveOverrides(data);
        });
      } else if (currentTab === 'scenes') {
        var scs = Array.prototype.slice.call(document.querySelectorAll('#stage [data-scene]'));
        var draftS = scs.map(function (s, idx) {
          var saved = (data.scenes && data.scenes[idx]) || {};
          return {
            title: saved.title || (s.querySelector('h3') ? s.querySelector('h3').textContent : ''),
            subtitle: saved.subtitle || (s.querySelector('p') ? s.querySelector('p').textContent : ''),
            media: saved.media || getMediaUrl(s)
          };
        });
        draftS.forEach(function (item, idx) {
          var box = document.createElement('div');
          box.className = 'adm-card';
          box.innerHTML = '<div class="adm-card-head"><span class="adm-card-label">Cena ' + String(idx + 1).padStart(2, '0') + '</span></div>';
          var tIn = document.createElement('input');
          tIn.className = 'adm-input';
          tIn.value = item.title;
          tIn.addEventListener('input', function () { item.title = tIn.value; });

          var sIn = document.createElement('input');
          sIn.className = 'adm-input';
          sIn.value = item.subtitle;
          sIn.addEventListener('input', function () { item.subtitle = sIn.value; });

          box.appendChild(tIn);
          box.appendChild(sIn);
          box.appendChild(createMediaEditor(item.media, function (u) { item.media = u; }));
          tabContent.appendChild(box);
        });
        addFooterSave(function () {
          data.scenes = draftS;
          return saveOverrides(data);
        });
      } else if (currentTab === 'suprema') {
        var sup = data.suprema || {};
        var supDraft = {
          lead: sup.lead || (document.querySelector('#linha-suprema .sec-lead') ? document.querySelector('#linha-suprema .sec-lead').textContent : ''),
          tag: sup.tag || (document.querySelector('.suprema-tag') ? document.querySelector('.suprema-tag').textContent : ''),
          title: sup.title || (document.querySelector('.suprema-card h3') ? document.querySelector('.suprema-card h3').textContent : ''),
          media: sup.media || getMediaUrl(document.querySelector('.suprema-media'))
        };
        var box = document.createElement('div');
        box.className = 'adm-card';
        box.innerHTML = '<div class="adm-card-head"><span class="adm-card-label">Produto-Estrela · Linha Suprema</span></div>';

        var lIn = document.createElement('textarea');
        lIn.className = 'adm-textarea';
        lIn.rows = 2;
        lIn.value = supDraft.lead;
        lIn.placeholder = 'Subtítulo da seção';
        lIn.addEventListener('input', function () { supDraft.lead = lIn.value; });

        var tagIn = document.createElement('input');
        tagIn.className = 'adm-input';
        tagIn.value = supDraft.tag;
        tagIn.placeholder = 'Etiqueta sobre a foto';
        tagIn.addEventListener('input', function () { supDraft.tag = tagIn.value; });

        var tIn = document.createElement('input');
        tIn.className = 'adm-input';
        tIn.value = supDraft.title;
        tIn.placeholder = 'Título do cartão';
        tIn.addEventListener('input', function () { supDraft.title = tIn.value; });

        box.appendChild(lIn);
        box.appendChild(tagIn);
        box.appendChild(tIn);
        box.appendChild(createMediaEditor(supDraft.media, function (u) { supDraft.media = u; }));
        tabContent.appendChild(box);
        addFooterSave(function () {
          data.suprema = supDraft;
          return saveOverrides(data);
        });
      } else if (currentTab === 'hero') {
        var hv = Array.prototype.slice.call(document.querySelectorAll('[data-hero-video]'));
        var hSaved = data.hero || {};
        var hDraft = {
          subtitle: hSaved.subtitle || (document.querySelector('.hero-content p') ? document.querySelector('.hero-content p').textContent : ''),
          videos: hv.map(function (v, idx) {
            return (hSaved.videos && hSaved.videos[idx]) || v.getAttribute('src') || '';
          })
        };
        var boxH = document.createElement('div');
        boxH.className = 'adm-card';
        boxH.innerHTML = '<div class="adm-card-head"><span class="adm-card-label">Capa Principal (Hero)</span></div>';
        var subIn = document.createElement('textarea');
        subIn.className = 'adm-textarea';
        subIn.rows = 2;
        subIn.value = hDraft.subtitle;
        subIn.addEventListener('input', function () { hDraft.subtitle = subIn.value; });
        boxH.appendChild(subIn);
        hDraft.videos.forEach(function (url, idx) {
          var lbl = document.createElement('span');
          lbl.className = 'adm-card-label';
          lbl.textContent = 'Vídeo de fundo ' + (idx + 1);
          boxH.appendChild(lbl);
          boxH.appendChild(createMediaEditor(url, function (u) { hDraft.videos[idx] = u; }));
        });
        tabContent.appendChild(boxH);
        addFooterSave(function () {
          data.hero = hDraft;
          return saveOverrides(data);
        });
      } else if (currentTab === 'security') {
        var form = document.createElement('form');
        form.className = 'adm-auth-box';
        form.style.margin = '0';
        form.innerHTML =
          '<h4>Alterar Senha do Painel</h4>' +
          '<input id="admCurPass" class="adm-input" type="password" required placeholder="Senha atual" />' +
          '<input id="admNewPass" class="adm-input" type="password" required minlength="6" placeholder="Nova senha (mín. 6 caracteres)" />' +
          '<p id="admSecMsg" class="adm-msg"></p>' +
          '<button type="submit" class="adm-btn">Atualizar Senha</button>';
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var cur = document.getElementById('admCurPass').value;
          var np = document.getElementById('admNewPass').value;
          var msg = document.getElementById('admSecMsg');
          if (cur !== (localStorage.getItem(PASS_KEY) || DEFAULT_PASS)) {
            msg.className = 'adm-msg';
            msg.textContent = 'Senha atual incorreta.';
            return;
          }
          localStorage.setItem(PASS_KEY, np);
          msg.className = 'adm-msg ok';
          msg.textContent = 'Senha atualizada com sucesso!';
          form.reset();
        });
        tabContent.appendChild(form);
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAdmin);
  } else {
    initAdmin();
  }
})();
