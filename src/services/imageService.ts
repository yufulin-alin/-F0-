import type { ImageGenerationResponse } from '@/types/types';

const APP_ID = import.meta.env.VITE_APP_ID;
const API_URL = 'https://api-integrations.appmiaoda.com/app-8c5jhqx2tzpd/api-Xa6JZ58oPMEa/api/miaoda/runtime/apicenter/source/proxy/api-Xa6JZ58oPMEa';

// 将文件转换为Base64
async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      // 移除data:image/xxx;base64,前缀
      const base64Data = base64.split(',')[1];
      resolve(base64Data);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// 获取文件的MIME类型
function getImageMimeType(file: File): string {
  const mimeType = file.type;
  if (['image/png', 'image/jpeg', 'image/webp'].includes(mimeType)) {
    return mimeType;
  }
  // 默认返回jpeg
  return 'image/jpeg';
}

// 调用图片生成API
export async function generateImage(
  prompt: string,
  referenceImages: File[] = []
): Promise<string> {
  try {
    // 构建请求体
    const parts: Array<{ text?: string; inline_data?: { mime_type: string; data: string } }> = [];

    // 添加参考图片
    for (const file of referenceImages) {
      const base64Data = await fileToBase64(file);
      const mimeType = getImageMimeType(file);
      parts.push({
        inline_data: {
          mime_type: mimeType,
          data: base64Data,
        },
      });
    }

    // 添加文本提示词
    parts.push({
      text: prompt,
    });

    const requestBody = {
      contents: [
        {
          parts,
        },
      ],
    };

    // 发送请求
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-App-Id': APP_ID,
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      throw new Error(`API请求失败: ${response.status} ${response.statusText}`);
    }

    const data: ImageGenerationResponse = await response.json();

    // 检查响应状态
    if (data.status !== 0) {
      if (data.status === 999) {
        throw new Error(data.msg || '图片生成失败');
      }
      throw new Error(data.msg || '图片生成失败');
    }

    // 提取生成的图片
    if (!data.candidates || data.candidates.length === 0) {
      throw new Error('未返回生成结果');
    }

    const candidate = data.candidates[0];
    if (!candidate.content || !candidate.content.parts || candidate.content.parts.length === 0) {
      throw new Error('未返回生成结果');
    }

    const text = candidate.content.parts[0].text;
    
    // 从Markdown格式中提取图片URL
    // 格式: ![image](data:image/png;base64,XXXXX...)
    const imageRegex = /!\[image\]\((data:image\/[^;]+;base64,[^)]+)\)/;
    const match = text.match(imageRegex);

    if (!match || !match[1]) {
      throw new Error('无法从响应中提取图片数据');
    }

    return match[1]; // 返回完整的data URL
  } catch (error) {
    console.error('图片生成失败:', error);
    throw error;
  }
}
