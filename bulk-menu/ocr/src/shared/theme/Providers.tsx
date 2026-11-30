'use client';
import { createTheme, ThemeProvider, CssBaseline } from '@mui/material';

const theme = createTheme({
  palette: { primary: { main: '#d65c12' }, background: { default: '#faf8f5', paper: '#ffffff' } },
  typography: { fontFamily: 'Arial, Helvetica, sans-serif', h4: { fontWeight: 750 }, h6: { fontWeight: 700 }, button: { textTransform: 'none', fontWeight: 600 } },
  shape: { borderRadius: 12 },
  components: { MuiCard: { defaultProps: { variant: 'outlined' } }, MuiButton: { defaultProps: { disableElevation: true } } },
});
export default function Providers({ children }: { children: React.ReactNode }) {
  return <ThemeProvider theme={theme}><CssBaseline />{children}</ThemeProvider>;
}
