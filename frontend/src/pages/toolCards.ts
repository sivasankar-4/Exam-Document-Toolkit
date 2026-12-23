import {
  CustomSpecIcon,
  DeclarationIcon,
  PdfIcon,
  PhotoIcon,
  SignatureIcon,
  ThumbIcon,
} from '../components/ToolIcons';

export const TOOLS = [
  { to: '/tools/photo', title: 'Photo Resizer', text: "Resize your photo to the required dimensions and file size.", icon: PhotoIcon },
  { to: '/tools/signature', title: 'Signature Resizer', text: "Resize your signature and adjust the background and contrast.", icon: SignatureIcon },
  { to: '/tools/thumb', title: 'Thumb Impression Resizer', text: "Crop and resize a thumb impression.", icon: ThumbIcon },
  { to: '/tools/declaration', title: 'Declaration Resizer', text: "Trim and resize a handwritten declaration.", icon: DeclarationIcon },
  { to: '/tools/pdf', title: 'PDF Tools', text: "Check, combine, extract, rotate or compress PDFs. You can also turn images into a PDF.", icon: PdfIcon },
  { to: '/tools/custom', title: 'Custom Image Resizer', text: "Choose your own dimensions, format and file size.", icon: CustomSpecIcon },
];
