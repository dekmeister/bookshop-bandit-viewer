import { render } from 'preact';
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/500.css';
import '@fontsource/figtree/600.css';
import '@fontsource/figtree/700.css';
import './styles/tokens.css';
import './styles/app.css';
import { App } from './app';

render(<App />, document.getElementById('app')!);
