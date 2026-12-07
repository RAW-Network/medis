// Frontend entry point: initializes UI components and opens Socket.IO connection.
import { initToast } from './components/Toast.js';
import { initModal } from './components/Modal.js';
import { initHeader } from './components/Header.js';
import { initDownloadForm } from './components/DownloadForm.js';
import { initVideoLibrary } from './components/VideoLibrary.js';
import { initFooter } from './components/Footer.js';
import { connect as connectWebSocket } from './services/websocket.js';

document.addEventListener('DOMContentLoaded', () => {
  initToast();
  initModal();
  initHeader();
  initDownloadForm();
  initVideoLibrary();
  initFooter();

  const brandBtn = document.getElementById('brand-btn');
  if (brandBtn) {
    brandBtn.addEventListener('click', () => {
      window.location.href = '/';
    });
  }

  connectWebSocket();
});
