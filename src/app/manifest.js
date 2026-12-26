export default function manifest() {
  return {
    name: 'EduManage Pro',
    short_name: 'EduManage',
    description: 'Advanced School Management System',
    start_url: '/',
    display: 'standalone',
    background_color: '#F2F5F8',
    theme_color: '#0A4A8F',
    shortcuts: [
      {
        name: 'Live Bus Tracker',
        short_name: 'Live Bus',
        description: 'Check live bus location and stop ETA',
        url: '/student/bus-track',
      },
      {
        name: 'Driver Trip Console',
        short_name: 'Driver GPS',
        description: 'Start trip and broadcast live bus GPS',
        url: '/driver/dashboard',
      },
    ],
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any maskable',
      },
    ],
  };
}
