export interface BankPagePalette {
  identityLabel: string
  primary50: string
  primary100: string
  primary200: string
  primary500: string
  primary600: string
  primary700: string
  primary800: string
  primary900: string
  buttonShadow: string
  pageAuraTopRight: string
  pageAuraBottomLeft: string
  bannerSurface: string
  bannerBorder: string
  bannerRibbon: string
}

export interface BankTheme {
  background: string
  foreground: string
  mutedForeground: string
  accent: string
  chipBackground: string
  shadow: string
  page: BankPagePalette
}

const defaultTheme: BankTheme = {
  background:
    'linear-gradient(135deg, #176f62 0%, #0b3e39 100%)',
  foreground: '#ffffff',
  mutedForeground: 'rgba(255, 255, 255, 0.72)',
  accent: '#7ce5ca',
  chipBackground: 'rgba(255, 255, 255, 0.18)',
  shadow: 'rgba(10, 63, 56, 0.28)',
  page: {
    identityLabel: 'Ambiente Financeiro • Open Finance',
    primary50: '#eefcf7',
    primary100: '#d5f7e8',
    primary200: '#aeeed4',
    primary500: '#1ca882',
    primary600: '#138a6b',
    primary700: '#106f57',
    primary800: '#105847',
    primary900: '#0e473a',
    buttonShadow: 'rgba(19, 138, 107, 0.24)',
    pageAuraTopRight: 'rgba(28, 168, 130, 0.14)',
    pageAuraBottomLeft: 'rgba(167, 243, 208, 0.18)',
    bannerSurface:
      'linear-gradient(135deg, #ffffff 0%, #effcf7 100%)',
    bannerBorder: '#c2f0dc',
    bannerRibbon:
      'linear-gradient(90deg, #1ca882 0%, #106f57 100%)',
  },
}

export const bankThemes: Record<string, BankTheme> = {
  nubank: {
    background:
      'linear-gradient(135deg, #5f0f8b 0%, #9f28c8 100%)',
    foreground: '#ffffff',
    mutedForeground: 'rgba(255, 255, 255, 0.75)',
    accent: '#ffffff',
    chipBackground: 'rgba(255, 255, 255, 0.2)',
    shadow: 'rgba(130, 10, 209, 0.34)',
    page: {
      identityLabel: 'Identidade Nubank • Open Finance',
      primary50: '#f8f2ff',
      primary100: '#efe0ff',
      primary200: '#dec0ff',
      primary500: '#9b30ff',
      primary600: '#820ad1',
      primary700: '#6b07ad',
      primary800: '#55068a',
      primary900: '#3e0466',
      buttonShadow: 'rgba(130, 10, 209, 0.26)',
      pageAuraTopRight: 'rgba(147, 51, 234, 0.15)',
      pageAuraBottomLeft: 'rgba(216, 180, 254, 0.22)',
      bannerSurface:
        'linear-gradient(135deg, #ffffff 0%, #f7efff 65%, #f0e1ff 100%)',
      bannerBorder: '#dfc4ff',
      bannerRibbon:
        'linear-gradient(90deg, #820ad1 0%, #b042ff 100%)',
    },
  },

  inter: {
    background:
      'linear-gradient(135deg, #ff7a00 0%, #f04b00 100%)',
    foreground: '#ffffff',
    mutedForeground: 'rgba(255, 255, 255, 0.8)',
    accent: '#ffffff',
    chipBackground: 'rgba(255, 255, 255, 0.22)',
    shadow: 'rgba(240, 75, 0, 0.32)',
    page: {
      identityLabel: 'Identidade Banco Inter • Open Finance',
      primary50: '#fff6ed',
      primary100: '#ffead5',
      primary200: '#ffd1a8',
      primary500: '#ff7a00',
      primary600: '#ea6300',
      primary700: '#c44f00',
      primary800: '#9c3e04',
      primary900: '#7d3307',
      buttonShadow: 'rgba(234, 99, 0, 0.26)',
      pageAuraTopRight: 'rgba(255, 122, 0, 0.16)',
      pageAuraBottomLeft: 'rgba(254, 215, 170, 0.25)',
      bannerSurface:
        'linear-gradient(135deg, #ffffff 0%, #fff5eb 60%, #ffe9d2 100%)',
      bannerBorder: '#ffd4ad',
      bannerRibbon:
        'linear-gradient(90deg, #ff7a00 0%, #f04b00 100%)',
    },
  },

  'mercado-pago': {
    background:
      'linear-gradient(135deg, #4ab9f1 0%, #007eb5 100%)',
    foreground: '#ffffff',
    mutedForeground: 'rgba(255, 255, 255, 0.82)',
    accent: '#ffffff',
    chipBackground: 'rgba(255, 255, 255, 0.22)',
    shadow: 'rgba(0, 158, 227, 0.32)',
    page: {
      identityLabel: 'Identidade Mercado Pago • Open Finance',
      primary50: '#eff9ff',
      primary100: '#dcf1fe',
      primary200: '#b8e3fd',
      primary500: '#009ee3',
      primary600: '#0084c2',
      primary700: '#00699e',
      primary800: '#05547e',
      primary900: '#084567',
      buttonShadow: 'rgba(0, 132, 194, 0.25)',
      pageAuraTopRight: 'rgba(0, 158, 227, 0.15)',
      pageAuraBottomLeft: 'rgba(186, 230, 253, 0.24)',
      bannerSurface:
        'linear-gradient(135deg, #ffffff 0%, #eef9ff 62%, #ddf1ff 100%)',
      bannerBorder: '#bae3fd',
      bannerRibbon:
        'linear-gradient(90deg, #009ee3 0%, #00699e 100%)',
    },
  },

  santander: {
    background:
      'linear-gradient(135deg, #ed1c24 0%, #a80712 100%)',
    foreground: '#ffffff',
    mutedForeground: 'rgba(255, 255, 255, 0.78)',
    accent: '#ffffff',
    chipBackground: 'rgba(255, 255, 255, 0.2)',
    shadow: 'rgba(220, 20, 29, 0.3)',
    page: {
      identityLabel: 'Identidade Santander • Open Finance',
      primary50: '#fff1f2',
      primary100: '#ffe1e3',
      primary200: '#ffc6ca',
      primary500: '#ec1c24',
      primary600: '#d41119',
      primary700: '#b00c13',
      primary800: '#8f0c12',
      primary900: '#740b10',
      buttonShadow: 'rgba(212, 17, 25, 0.24)',
      pageAuraTopRight: 'rgba(236, 28, 36, 0.13)',
      pageAuraBottomLeft: 'rgba(254, 205, 211, 0.22)',
      bannerSurface:
        'linear-gradient(135deg, #ffffff 0%, #fff2f3 62%, #ffe4e6 100%)',
      bannerBorder: '#fecdd3',
      bannerRibbon:
        'linear-gradient(90deg, #ec1c24 0%, #a80712 100%)',
    },
  },

  itau: {
    background:
      'linear-gradient(135deg, #ff7a1a 0%, #e94b00 100%)',
    foreground: '#ffffff',
    mutedForeground: 'rgba(255, 255, 255, 0.78)',
    accent: '#173f82',
    chipBackground: 'rgba(255, 255, 255, 0.22)',
    shadow: 'rgba(233, 75, 0, 0.3)',
    page: {
      identityLabel: 'Identidade Itaú • Open Finance',
      primary50: '#fff6ee',
      primary100: '#ffe9d4',
      primary200: '#ffcea3',
      primary500: '#ff7200',
      primary600: '#ec6200',
      primary700: '#c44e00',
      primary800: '#173f82',
      primary900: '#102c5c',
      buttonShadow: 'rgba(236, 98, 0, 0.25)',
      pageAuraTopRight: 'rgba(255, 114, 0, 0.15)',
      pageAuraBottomLeft: 'rgba(23, 63, 130, 0.1)',
      bannerSurface:
        'linear-gradient(135deg, #ffffff 0%, #fff5ec 60%, #eef3fc 100%)',
      bannerBorder: '#ffd4ad',
      bannerRibbon:
        'linear-gradient(90deg, #ec6200 0%, #173f82 100%)',
    },
  },

  'banco-do-brasil': {
    background:
      'linear-gradient(135deg, #fddd28 0%, #f4bb00 100%)',
    foreground: '#173a78',
    mutedForeground: 'rgba(23, 58, 120, 0.7)',
    accent: '#173a78',
    chipBackground: 'rgba(255, 255, 255, 0.34)',
    shadow: 'rgba(210, 161, 0, 0.28)',
    page: {
      identityLabel: 'Identidade Banco do Brasil • Open Finance',
      primary50: '#eff5ff',
      primary100: '#fef9c3',
      primary200: '#bfdbfe',
      primary500: '#1d4ed8',
      primary600: '#173a78',
      primary700: '#122e61',
      primary800: '#0f244d',
      primary900: '#0b1b3b',
      buttonShadow: 'rgba(23, 58, 120, 0.24)',
      pageAuraTopRight: 'rgba(250, 204, 21, 0.22)',
      pageAuraBottomLeft: 'rgba(29, 78, 216, 0.12)',
      bannerSurface:
        'linear-gradient(135deg, #ffffff 0%, #fefce8 55%, #eff6ff 100%)',
      bannerBorder: '#fde047',
      bannerRibbon:
        'linear-gradient(90deg, #facc15 0%, #173a78 100%)',
    },
  },

  bradesco: {
    background:
      'linear-gradient(135deg, #d7195f 0%, #940735 100%)',
    foreground: '#ffffff',
    mutedForeground: 'rgba(255, 255, 255, 0.76)',
    accent: '#ffffff',
    chipBackground: 'rgba(255, 255, 255, 0.2)',
    shadow: 'rgba(148, 7, 53, 0.3)',
    page: {
      identityLabel: 'Identidade Bradesco • Open Finance',
      primary50: '#fff0f6',
      primary100: '#ffe0ec',
      primary200: '#ffc2da',
      primary500: '#e11d68',
      primary600: '#cc0952',
      primary700: '#a60742',
      primary800: '#870736',
      primary900: '#6b062b',
      buttonShadow: 'rgba(204, 9, 82, 0.25)',
      pageAuraTopRight: 'rgba(215, 25, 95, 0.14)',
      pageAuraBottomLeft: 'rgba(251, 207, 232, 0.22)',
      bannerSurface:
        'linear-gradient(135deg, #ffffff 0%, #fff1f7 62%, #ffe3ef 100%)',
      bannerBorder: '#fbcfe8',
      bannerRibbon:
        'linear-gradient(90deg, #d7195f 0%, #940735 100%)',
    },
  },

  caixa: {
    background:
      'linear-gradient(135deg, #1277b4 0%, #07558d 100%)',
    foreground: '#ffffff',
    mutedForeground: 'rgba(255, 255, 255, 0.76)',
    accent: '#ef9f1a',
    chipBackground: 'rgba(255, 255, 255, 0.2)',
    shadow: 'rgba(7, 85, 141, 0.3)',
    page: {
      identityLabel: 'Identidade Caixa • Open Finance',
      primary50: '#eff7ff',
      primary100: '#dbeefe',
      primary200: '#bcdcfb',
      primary500: '#1277b4',
      primary600: '#0a629b',
      primary700: '#074e7d',
      primary800: '#074066',
      primary900: '#063352',
      buttonShadow: 'rgba(10, 98, 155, 0.24)',
      pageAuraTopRight: 'rgba(18, 119, 180, 0.15)',
      pageAuraBottomLeft: 'rgba(239, 159, 26, 0.14)',
      bannerSurface:
        'linear-gradient(135deg, #ffffff 0%, #eff7ff 60%, #fff8eb 100%)',
      bannerBorder: '#bfdcfb',
      bannerRibbon:
        'linear-gradient(90deg, #1277b4 0%, #ef9f1a 100%)',
    },
  },

  'c6-bank': {
    background:
      'linear-gradient(135deg, #242424 0%, #060606 100%)',
    foreground: '#ffffff',
    mutedForeground: 'rgba(255, 255, 255, 0.68)',
    accent: '#ffffff',
    chipBackground: 'rgba(255, 255, 255, 0.16)',
    shadow: 'rgba(0, 0, 0, 0.32)',
    page: {
      identityLabel: 'Identidade C6 Bank Carbon • Open Finance',
      primary50: '#f5f6f8',
      primary100: '#e9ecf1',
      primary200: '#d2d8e2',
      primary500: '#334155',
      primary600: '#1e293b',
      primary700: '#0f172a',
      primary800: '#0b1120',
      primary900: '#060911',
      buttonShadow: 'rgba(15, 23, 42, 0.22)',
      pageAuraTopRight: 'rgba(71, 85, 105, 0.12)',
      pageAuraBottomLeft: 'rgba(203, 213, 225, 0.26)',
      bannerSurface:
        'linear-gradient(135deg, #ffffff 0%, #f5f7fa 62%, #eaeef4 100%)',
      bannerBorder: '#cbd5e1',
      bannerRibbon:
        'linear-gradient(90deg, #111827 0%, #64748b 100%)',
    },
  },

  picpay: {
    background:
      'linear-gradient(135deg, #20c96b 0%, #087a42 100%)',
    foreground: '#ffffff',
    mutedForeground: 'rgba(255, 255, 255, 0.77)',
    accent: '#ffffff',
    chipBackground: 'rgba(255, 255, 255, 0.2)',
    shadow: 'rgba(8, 122, 66, 0.3)',
    page: {
      identityLabel: 'Identidade PicPay • Open Finance',
      primary50: '#edfdf4',
      primary100: '#d3f9e3',
      primary200: '#aaf0c8',
      primary500: '#1dc467',
      primary600: '#11a352',
      primary700: '#0d8241',
      primary800: '#0c6735',
      primary900: '#0a542c',
      buttonShadow: 'rgba(17, 163, 82, 0.25)',
      pageAuraTopRight: 'rgba(32, 201, 107, 0.15)',
      pageAuraBottomLeft: 'rgba(167, 243, 208, 0.22)',
      bannerSurface:
        'linear-gradient(135deg, #ffffff 0%, #edfdf4 65%, #dcfce7 100%)',
      bannerBorder: '#a7f3d0',
      bannerRibbon:
        'linear-gradient(90deg, #20c96b 0%, #087a42 100%)',
    },
  },

  'btg-pactual': {
    background:
      'linear-gradient(135deg, #163b66 0%, #071c35 100%)',
    foreground: '#ffffff',
    mutedForeground: 'rgba(255, 255, 255, 0.7)',
    accent: '#87b9e8',
    chipBackground: 'rgba(255, 255, 255, 0.16)',
    shadow: 'rgba(7, 28, 53, 0.32)',
    page: {
      identityLabel: 'Identidade BTG Pactual • Open Finance',
      primary50: '#f0f5fb',
      primary100: '#dde9f7',
      primary200: '#bed5ef',
      primary500: '#1f538f',
      primary600: '#163b66',
      primary700: '#102d4f',
      primary800: '#0b223d',
      primary900: '#07172b',
      buttonShadow: 'rgba(22, 59, 102, 0.24)',
      pageAuraTopRight: 'rgba(31, 83, 143, 0.14)',
      pageAuraBottomLeft: 'rgba(186, 214, 247, 0.24)',
      bannerSurface:
        'linear-gradient(135deg, #ffffff 0%, #f1f6fc 62%, #e3eef9 100%)',
      bannerBorder: '#c3d9f2',
      bannerRibbon:
        'linear-gradient(90deg, #163b66 0%, #3b82f6 100%)',
    },
  },

  neon: {
    background:
      'linear-gradient(135deg, #20d8e8 0%, #1384c4 100%)',
    foreground: '#ffffff',
    mutedForeground: 'rgba(255, 255, 255, 0.78)',
    accent: '#ffffff',
    chipBackground: 'rgba(255, 255, 255, 0.2)',
    shadow: 'rgba(19, 132, 196, 0.3)',
    page: {
      identityLabel: 'Identidade Banco Neon • Open Finance',
      primary50: '#ecfdff',
      primary100: '#cff8fe',
      primary200: '#a5effc',
      primary500: '#06b6d4',
      primary600: '#0891b2',
      primary700: '#0e7490',
      primary800: '#155e75',
      primary900: '#164e63',
      buttonShadow: 'rgba(8, 145, 178, 0.25)',
      pageAuraTopRight: 'rgba(32, 216, 232, 0.17)',
      pageAuraBottomLeft: 'rgba(165, 243, 252, 0.25)',
      bannerSurface:
        'linear-gradient(135deg, #ffffff 0%, #ecfeff 62%, #d9f9ff 100%)',
      bannerBorder: '#a5f3fc',
      bannerRibbon:
        'linear-gradient(90deg, #20d8e8 0%, #1384c4 100%)',
    },
  },

  pagbank: {
    background:
      'linear-gradient(135deg, #86d51c 0%, #3a960a 100%)',
    foreground: '#ffffff',
    mutedForeground: 'rgba(255, 255, 255, 0.78)',
    accent: '#ffffff',
    chipBackground: 'rgba(255, 255, 255, 0.2)',
    shadow: 'rgba(58, 150, 10, 0.3)',
    page: {
      identityLabel: 'Identidade PagBank • Open Finance',
      primary50: '#f5fee7',
      primary100: '#e7fccb',
      primary200: '#cef89d',
      primary500: '#65a30d',
      primary600: '#4d7c0f',
      primary700: '#3f6212',
      primary800: '#365314',
      primary900: '#1a2e05',
      buttonShadow: 'rgba(77, 124, 15, 0.24)',
      pageAuraTopRight: 'rgba(132, 204, 22, 0.16)',
      pageAuraBottomLeft: 'rgba(217, 249, 157, 0.25)',
      bannerSurface:
        'linear-gradient(135deg, #ffffff 0%, #f7fee7 62%, #ecfccb 100%)',
      bannerBorder: '#d9f99d',
      bannerRibbon:
        'linear-gradient(90deg, #84cc16 0%, #3f6212 100%)',
    },
  },

  xp: {
    background:
      'linear-gradient(135deg, #242424 0%, #080808 100%)',
    foreground: '#ffffff',
    mutedForeground: 'rgba(255, 255, 255, 0.68)',
    accent: '#f3c72b',
    chipBackground: 'rgba(255, 255, 255, 0.15)',
    shadow: 'rgba(0, 0, 0, 0.34)',
    page: {
      identityLabel: 'Identidade XP Investimentos • Open Finance',
      primary50: '#fefbec',
      primary100: '#fbf3cb',
      primary200: '#f5e28e',
      primary500: '#ca8a04',
      primary600: '#a16207',
      primary700: '#854d0e',
      primary800: '#422006',
      primary900: '#1c1917',
      buttonShadow: 'rgba(161, 98, 7, 0.22)',
      pageAuraTopRight: 'rgba(243, 199, 43, 0.18)',
      pageAuraBottomLeft: 'rgba(229, 231, 235, 0.25)',
      bannerSurface:
        'linear-gradient(135deg, #ffffff 0%, #fefce8 60%, #f5f5f4 100%)',
      bannerBorder: '#fde047',
      bannerRibbon:
        'linear-gradient(90deg, #18181b 0%, #eab308 100%)',
    },
  },
}

export function getBankTheme(bankId: string): BankTheme {
  return bankThemes[bankId] ?? defaultTheme
}
