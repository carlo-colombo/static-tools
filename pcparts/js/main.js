/* Entry point: mounts the Vue app and starts the engine. */
import { createApp } from '../vendor/vue.esm-browser.prod.js';
import App from './components/App.js';
import { actions } from './store.js';

createApp(App).mount('#app');
actions.boot();

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('../sw.js').catch(error => console.warn('Service worker registration failed.', error));
    });
}
