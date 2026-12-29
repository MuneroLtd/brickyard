// The film's pictures, one to a chapter, drawn as SVG so the page needs no image file. Demo content: a ferry crossing.
const picture = (sky: string, light: string, scene: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="${sky}"/>${light}${scene}</svg>`,
  )}`

const ferry = (x: number, y: number, size: number) =>
  `<g transform="translate(${x} ${y}) scale(${size})"><path d="M0 40h200l-22 40H24z" fill="#1b2478"/><path d="M34 14h118v26H34z" fill="#fff"/><path d="M52-8h64v22H52z" fill="#fff"/><path d="M84-34h20v26H84z" fill="#f4aa3d"/><path d="M44 22h12v9H44zm22 0h12v9H66zm22 0h12v9H88zm22 0h12v9h-12z" fill="#2a35c9"/></g>`

const sea = (y: number, color: string) => `<path d="M0 ${y}q40-14 80 0t80 0 80 0 80 0 80 0 80 0 80 0 80 0V360H0z" fill="${color}"/>`

export const PICTURES = {
  quay: picture(
    '#f9cf8c',
    '<circle cx="540" cy="130" r="52" fill="#e8743b"/>',
    `${sea(232, '#2a7f8f')}${ferry(250, 160, 1.15)}<path d="M0 214h190v146H0z" fill="#3a2a4f"/><path d="M30 130h100v84H30z" fill="#7a3b5d"/><path d="M20 130l60-42 60 42z" fill="#3a2a4f"/><path d="M50 156h22v26H50zm38 0h22v26H88z" fill="#f9cf8c"/>${sea(300, '#14505f')}`,
  ),
  lighthouse: picture(
    '#f3a27a',
    '<circle cx="140" cy="196" r="70" fill="#f9d27d"/>',
    `<path d="M400 236l90-70h90l60 50v60H380z" fill="#4a2a55"/><path d="M506 166l10-108h36l10 108z" fill="#fff"/><path d="M511 116h46l3 26h-52z" fill="#c8372d"/><path d="M510 34h48v24h-48z" fill="#f9d27d"/><path d="M504 34l30-22 30 22z" fill="#c8372d"/>${sea(236, '#5a4a8f')}${ferry(120, 214, 0.8)}${sea(290, '#352a6b')}`,
  ),
  water: picture(
    '#2a35c9',
    '<circle cx="500" cy="84" r="40" fill="#f3f5f7"/><path d="M78 58h5v5h-5zm110 50h5v5h-5zM298 44h5v5h-5zm92 84h5v5h-5zm210 20h5v5h-5z" fill="#f3f5f7"/>',
    `${sea(224, '#1b2478')}${ferry(200, 164, 1.1)}${sea(284, '#111850')}`,
  ),
  arrival: picture(
    '#0f5f69',
    '<circle cx="96" cy="80" r="30" fill="#d4ecee"/>',
    `<path d="M0 236l120-90 110 70 130-110 280 150v30H0z" fill="#0a3f47"/><path d="M400 206h14v14h-14zm34-10h14v14h-14zm36 14h14v14h-14zm40-6h14v14h-14zm36 16h14v14h-14z" fill="#f4aa3d"/>${sea(246, '#0b2f3a')}${ferry(110, 206, 0.9)}${sea(304, '#071f27')}`,
  ),
} as const
