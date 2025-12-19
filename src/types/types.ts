// 用户Profile类型
export interface Profile {
  id: string;
  username?: string;
  email?: string;
  created_at?: string;
  updated_at?: string;
}

// 生成历史记录类型
export interface GenerationHistory {
  id: string;
  prompt: string;
  reference_images: string[] | null;
  generated_image_url: string;
  style: string | null;
  created_at: string;
}

// 图片生成请求类型
export interface ImageGenerationRequest {
  prompt: string;
  referenceImages?: File[];
  style?: string;
}

// 图片生成API响应类型
export interface ImageGenerationResponse {
  status: number;
  msg: string;
  candidates: Array<{
    content: {
      role: string;
      parts: Array<{
        text: string;
      }>;
    };
    finishReason: string;
    safetyRatings: unknown[];
  }>;
}

// 图片风格选项
export const IMAGE_STYLES = [
  { value: 'realistic', label: '写实风格' },
  { value: 'cartoon', label: '卡通风格' },
  { value: 'oil-painting', label: '油画风格' },
  { value: 'illustration', label: '插画风格' },
  { value: 'anime', label: '动漫风格' },
  { value: 'watercolor', label: '水彩风格' },
  { value: 'sketch', label: '素描风格' },
  { value: 'cyberpunk', label: '赛博朋克风格' },
] as const;
