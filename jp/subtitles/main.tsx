import { createRoot } from 'react-dom/client';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { SettingsProvider } from '@project/common/settings';
import { createTheme } from '@project/common/theme';
import { ExtensionSettingsStorage } from '@/services/extension-settings-storage';
import StructuralPopup from '@/services/japanese/StructuralPopup';

const tabId = Number(new URLSearchParams(location.search).get('tab'));
const root = createRoot(document.getElementById('root')!);
async function start() {
    if (!Number.isSafeInteger(tabId) || tabId <= 0) throw Error();
    const settings = new SettingsProvider(new ExtensionSettingsStorage());
    const theme = createTheme(await settings.getSingle('themeType'));
    root.render(
        <ThemeProvider theme={theme}>
            <CssBaseline />
            <StructuralPopup tabId={tabId} detached onClose={() => window.close()} />
        </ThemeProvider>
    );
}
void start().catch(() => root.render(<p>Open Japanese subtitles from the extension on the video tab.</p>));
