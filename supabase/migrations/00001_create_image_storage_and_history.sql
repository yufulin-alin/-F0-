-- 创建图片存储bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'app-8c5jhqx2tzpd_reference_images',
  'app-8c5jhqx2tzpd_reference_images',
  true,
  1048576, -- 1MB
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif']
);

-- 设置存储策略：允许所有人上传和读取
CREATE POLICY "Allow public upload"
ON storage.objects FOR INSERT
TO public
WITH CHECK (bucket_id = 'app-8c5jhqx2tzpd_reference_images');

CREATE POLICY "Allow public read"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'app-8c5jhqx2tzpd_reference_images');

CREATE POLICY "Allow public delete"
ON storage.objects FOR DELETE
TO public
USING (bucket_id = 'app-8c5jhqx2tzpd_reference_images');

-- 创建生成历史记录表
CREATE TABLE generation_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prompt TEXT NOT NULL,
  reference_images TEXT[], -- 参考图片URL数组
  generated_image_url TEXT NOT NULL,
  style TEXT, -- 风格类型
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 创建索引以提高查询性能
CREATE INDEX idx_generation_history_created_at ON generation_history(created_at DESC);

-- 设置RLS策略：允许所有人读取和插入
ALTER TABLE generation_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read history"
ON generation_history FOR SELECT
TO public
USING (true);

CREATE POLICY "Allow public insert history"
ON generation_history FOR INSERT
TO public
WITH CHECK (true);

CREATE POLICY "Allow public delete history"
ON generation_history FOR DELETE
TO public
USING (true);