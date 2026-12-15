import { QrCode } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  "id": "qr",
  "order": 14,
  "title": "QR Code Generator",
  "category": "Generators",
  "description": "Create codes for links, Wi-Fi and contacts.",
  "keywords": [
    "wifi",
    "vcard",
    "png",
    "svg"
  ],
  "modes": [
    "Text",
    "URL",
    "Wi-Fi",
    "Contact"
  ],
  "action": "Text",
  "sample": "Offline Developer Toolbox",
  icon: QrCode,
} satisfies Tool
