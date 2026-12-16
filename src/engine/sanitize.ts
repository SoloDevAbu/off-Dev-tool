import DOMPurify from 'dompurify'

export function sanitize(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['p','br','hr','h1','h2','h3','h4','h5','h6','blockquote','ul','ol','li',
      'em','strong','s','pre','code','span','table','thead','tbody','th','td','tr'],
    ALLOWED_ATTR: ['class','start'], ALLOW_DATA_ATTR: false, ALLOW_ARIA_ATTR: false,
  })
}
