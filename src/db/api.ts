import { supabase } from './supabase';
import type { GenerationHistory } from '@/types/types';

// 获取生成历史记录
export async function getGenerationHistory(limit = 20): Promise<GenerationHistory[]> {
  const { data, error } = await supabase
    .from('generation_history')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('获取生成历史失败:', error);
    throw error;
  }

  return Array.isArray(data) ? data : [];
}

// 添加生成历史记录
export async function addGenerationHistory(
  prompt: string,
  generatedImageUrl: string,
  referenceImages: string[] | null = null,
  style: string | null = null
): Promise<GenerationHistory> {
  const { data, error } = await supabase
    .from('generation_history')
    .insert({
      prompt: prompt || null,
      reference_images: referenceImages,
      generated_image_url: generatedImageUrl,
      style: style || null,
    })
    .select()
    .maybeSingle();

  if (error) {
    console.error('添加生成历史失败:', error);
    throw error;
  }

  if (!data) {
    throw new Error('添加生成历史失败：未返回数据');
  }

  return data;
}

// 删除生成历史记录
export async function deleteGenerationHistory(id: string): Promise<void> {
  const { error } = await supabase
    .from('generation_history')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('删除生成历史失败:', error);
    throw error;
  }
}

// 上传参考图片到Supabase Storage
export async function uploadReferenceImage(file: File): Promise<string> {
  const fileExt = file.name.split('.').pop();
  const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
  const filePath = `${fileName}`;

  const { data, error } = await supabase.storage
    .from('app-8c5jhqx2tzpd_reference_images')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
    });

  if (error) {
    console.error('上传图片失败:', error);
    throw error;
  }

  // 获取公共URL
  const { data: urlData } = supabase.storage
    .from('app-8c5jhqx2tzpd_reference_images')
    .getPublicUrl(data.path);

  return urlData.publicUrl;
}

// 从Supabase Storage删除图片
export async function deleteStorageImage(url: string): Promise<void> {
  try {
    // 从URL中提取文件路径
    const urlObj = new URL(url);
    const pathParts = urlObj.pathname.split('/');
    const fileName = pathParts[pathParts.length - 1];

    const { error } = await supabase.storage
      .from('app-8c5jhqx2tzpd_reference_images')
      .remove([fileName]);

    if (error) {
      console.error('删除存储图片失败:', error);
      throw error;
    }
  } catch (error) {
    console.error('删除存储图片失败:', error);
    throw error;
  }
}
