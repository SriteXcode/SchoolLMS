/**
 * CampusGrid Design System Tokens
 * Standardized enterprise/academic portal theme derived from the EduManage dashboard.
 */
export const CAMPUS_GRID_THEME = {
  name: 'CampusGrid',
  colors: {
    amber: '#F2A900',
    navy: '#0A4A8F',
    navyDark: '#083B73',
    cerulean: '#1A6EC4',
    royal: '#1877D2',
    teal: '#26BFA3',
    tealLight: '#2CE2B7',
    coral: '#FF6080',
    coralDark: '#F74E6F',
    canvas: '#F2F5F8',
    surface: '#FFFFFF',
    border: '#E2E8F0',
  },
  layout: {
    topbarHeight: '56px', // h-14
    sidebarWidth: '240px', // w-60
    maxContentWidth: '1380px',
    panelRadius: '6px', // rounded-md
  },
  typography: {
    brand: '18px',
    schoolName: '15.5px',
    panelTitle: '15.5px',
    kpiTitle: '14.5px',
    kpiValue: '24px',
    navItem: '13px',
    bodyRow: '13px',
    meta: '11.5px',
  },
  kpiGradients: {
    teal: 'bg-gradient-to-br from-[#2CE2B7] to-[#26BFA3]',
    coral: 'bg-gradient-to-br from-[#FF6080] to-[#F74E6F]',
    royal: 'bg-gradient-to-br from-[#1877D2] to-[#0D5BB5]',
    amber: 'bg-gradient-to-br from-[#FBC02D] to-[#F5A323]',
  },
};

export default CAMPUS_GRID_THEME;
