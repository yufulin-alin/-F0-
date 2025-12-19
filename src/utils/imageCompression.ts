// 图片压缩工具
const MAX_FILE_SIZE = 1024 * 1024; // 1MB
const MAX_WIDTH = 1920; // 最大宽度1080p
const MAX_HEIGHT = 1080; // 最大高度1080p
const INITIAL_QUALITY = 0.8; // 初始质量

// 压缩图片
export async function compressImage(file: File): Promise<File> {
  // 如果文件已经小于1MB，直接返回
  if (file.size <= MAX_FILE_SIZE) {
    return file;
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      const img = new Image();
      
      img.onload = async () => {
        try {
          // 计算新的尺寸（保持宽高比）
          let width = img.width;
          let height = img.height;

          if (width > MAX_WIDTH || height > MAX_HEIGHT) {
            const ratio = Math.min(MAX_WIDTH / width, MAX_HEIGHT / height);
            width = Math.floor(width * ratio);
            height = Math.floor(height * ratio);
          }

          // 创建canvas
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('无法创建canvas上下文'));
            return;
          }

          // 绘制图片
          ctx.drawImage(img, 0, 0, width, height);

          // 尝试不同的质量级别，直到文件大小小于1MB
          let quality = INITIAL_QUALITY;
          let blob: Blob | null = null;

          while (quality > 0.1) {
            blob = await new Promise<Blob | null>((resolveBlob) => {
              canvas.toBlob(
                (b) => resolveBlob(b),
                'image/webp',
                quality
              );
            });

            if (!blob) {
              reject(new Error('图片压缩失败'));
              return;
            }

            if (blob.size <= MAX_FILE_SIZE) {
              break;
            }

            quality -= 0.1;
          }

          if (!blob) {
            reject(new Error('图片压缩失败'));
            return;
          }

          // 创建新的File对象
          const compressedFile = new File(
            [blob],
            file.name.replace(/\.[^.]+$/, '.webp'),
            { type: 'image/webp' }
          );

          resolve(compressedFile);
        } catch (error) {
          reject(error);
        }
      };

      img.onerror = () => {
        reject(new Error('图片加载失败'));
      };

      img.src = e.target?.result as string;
    };

    reader.onerror = () => {
      reject(new Error('文件读取失败'));
    };

    reader.readAsDataURL(file);
  });
}

// 格式化文件大小
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
}

// 验证文件名（只包含英文字母和数字）
export function sanitizeFileName(fileName: string): string {
  const ext = fileName.split('.').pop() || '';
  const nameWithoutExt = fileName.replace(/\.[^.]+$/, '');
  const sanitized = nameWithoutExt.replace(/[^a-zA-Z0-9]/g, '_');
  return `${sanitized}.${ext}`;
}
