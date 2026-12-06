import type { Artwork } from '../../../shared/document';

export const library: Artwork[] = [
  { id:'tide', name:'潮汐曲线', ink:'#f8b77c', ground:'#211721', mode:'wave' },
  { id:'grid', name:'折射光栅', ink:'#83a6fc', ground:'#151a44', mode:'grid' },
  { id:'rings', name:'回声圆谱', ink:'#ffa362', ground:'#27132e', mode:'rings' },
];

export async function loadArtwork(file: File): Promise<Artwork> {
  if (!file.type.startsWith('image/')) throw new Error('请选择图片文件。');
  if (file.size > 16*1024*1024) throw new Error('图片不得超过 16 MB。');
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return {id:crypto.randomUUID(),name:file.name,ink:'#ffbf93',ground:'#201b30',mode:'image',image};
  } catch {
    throw new Error('图片无法解码，请换一张。');
  } finally {
    URL.revokeObjectURL(url);
  }
}
