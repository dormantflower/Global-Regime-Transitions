import { createTheme } from '@mui/material/styles';

declare module '@mui/material/styles' {
  interface Palette {
    custom: {
      parliamentary: string;
      presidential: string;
      mixed: string;
      military: string;
      civilian: string;
      royalDic: string;
      other: string;
    };
  }
  interface PaletteOptions {
    custom?: {
      parliamentary?: string;
      presidential?: string;
      mixed?: string;
      military?: string;
      civilian?: string;
      royalDic?: string;
      other?: string;
    };
  }
}

export const theme = createTheme({
  palette: {
    primary: {
      main: '#1976d2',
      light: '#42a5f5',
      dark: '#1565c0',
      contrastText: '#fff',
    },
    custom: {
        parliamentary: '#2563eb',
        mixed: '#41c6fff0',
        presidential: '#4c9bfcf5',
        military: '#b91c1c',
        civilian: '#ef4444',
        royalDic: '#f87171',
        other: '#94a3b8',
    }
  }
});