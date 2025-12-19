import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Upload, X, Download, Trash2, Sparkles, Image as ImageIcon } from 'lucide-react';
import { generateImage } from '@/services/imageService';
import { addGenerationHistory, getGenerationHistory, deleteGenerationHistory, uploadReferenceImage } from '@/db/api';
import { compressImage, formatFileSize, sanitizeFileName } from '@/utils/imageCompression';
import { IMAGE_STYLES, type GenerationHistory } from '@/types/types';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';

export default function HomePage() {
  const { toast } = useToast();
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('');
  const [referenceImages, setReferenceImages] = useState<File[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [history, setHistory] = useState<GenerationHistory[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 加载历史记录
  const loadHistory = async () => {
    setIsLoadingHistory(true);
    try {
      const data = await getGenerationHistory(20);
      setHistory(data);
    } catch (error) {
      console.error('加载历史记录失败:', error);
      toast({
        title: '加载失败',
        description: '无法加载历史记录，请稍后重试',
        variant: 'destructive',
      });
    } finally {
      setIsLoadingHistory(false);
    }
  };

  // 处理文件选择
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploadProgress(0);
    const validFiles: File[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      
      // 验证文件类型
      if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'].includes(file.type)) {
        toast({
          title: '文件类型不支持',
          description: `文件 ${file.name} 类型不支持，仅支持 PNG、JPEG、WEBP、GIF、AVIF`,
          variant: 'destructive',
        });
        continue;
      }

      // 检查文件大小并压缩
      try {
        let processedFile = file;
        const originalSize = file.size;

        if (file.size > 1024 * 1024) {
          toast({
            title: '正在压缩图片',
            description: `${file.name} 超过1MB，正在自动压缩...`,
          });
          processedFile = await compressImage(file);
          toast({
            title: '压缩完成',
            description: `原始大小: ${formatFileSize(originalSize)}, 压缩后: ${formatFileSize(processedFile.size)}`,
          });
        }

        // 验证文件名
        const sanitizedName = sanitizeFileName(processedFile.name);
        if (sanitizedName !== processedFile.name) {
          processedFile = new File([processedFile], sanitizedName, { type: processedFile.type });
        }

        validFiles.push(processedFile);
        setUploadProgress(((i + 1) / files.length) * 100);
      } catch (error) {
        console.error('处理文件失败:', error);
        toast({
          title: '处理失败',
          description: `无法处理文件 ${file.name}`,
          variant: 'destructive',
        });
      }
    }

    setReferenceImages((prev) => [...prev, ...validFiles]);
    setUploadProgress(100);

    // 重置文件输入
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // 移除参考图片
  const removeReferenceImage = (index: number) => {
    setReferenceImages((prev) => prev.filter((_, i) => i !== index));
  };

  // 生成图片
  const handleGenerate = async () => {
    if (!prompt.trim() && referenceImages.length === 0) {
      toast({
        title: '请输入提示词或上传参考图片',
        description: '至少需要提供文字描述或参考图片',
        variant: 'destructive',
      });
      return;
    }

    setIsGenerating(true);
    setGeneratedImage(null);

    try {
      // 构建完整的提示词
      let fullPrompt = prompt.trim();
      if (style) {
        const styleLabel = IMAGE_STYLES.find((s) => s.value === style)?.label || '';
        fullPrompt = `${fullPrompt}${fullPrompt ? '，' : ''}${styleLabel}`;
      }

      // 调用API生成图片
      const imageDataUrl = await generateImage(fullPrompt, referenceImages);
      setGeneratedImage(imageDataUrl);

      // 上传参考图片到Supabase（如果有）
      const referenceImageUrls: string[] = [];
      for (const file of referenceImages) {
        try {
          const url = await uploadReferenceImage(file);
          referenceImageUrls.push(url);
        } catch (error) {
          console.error('上传参考图片失败:', error);
        }
      }

      // 保存到历史记录
      await addGenerationHistory(
        fullPrompt,
        imageDataUrl,
        referenceImageUrls.length > 0 ? referenceImageUrls : null,
        style || null
      );

      toast({
        title: '生成成功',
        description: '图片已生成并保存到历史记录',
      });

      // 重新加载历史记录
      loadHistory();
    } catch (error) {
      console.error('生成图片失败:', error);
      toast({
        title: '生成失败',
        description: error instanceof Error ? error.message : '图片生成失败，请稍后重试',
        variant: 'destructive',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  // 下载图片
  const handleDownload = (imageUrl: string, fileName = 'generated-image.png') => {
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // 删除历史记录
  const handleDeleteHistory = async (id: string) => {
    try {
      await deleteGenerationHistory(id);
      setHistory((prev) => prev.filter((item) => item.id !== id));
      toast({
        title: '删除成功',
        description: '历史记录已删除',
      });
    } catch (error) {
      console.error('删除历史记录失败:', error);
      toast({
        title: '删除失败',
        description: '无法删除历史记录，请稍后重试',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">Nana BananaPro</h1>
              <p className="text-sm text-muted-foreground">AI图片生成工具</p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <Tabs defaultValue="generate" className="w-full" onValueChange={(value) => {
          if (value === 'history') {
            loadHistory();
          }
        }}>
          <TabsList className="grid w-full max-w-md mx-auto grid-cols-2">
            <TabsTrigger value="generate">生成图片</TabsTrigger>
            <TabsTrigger value="history">历史记录</TabsTrigger>
          </TabsList>

          {/* 生成图片标签页 */}
          <TabsContent value="generate" className="space-y-6">
            <div className="grid gap-6 xl:grid-cols-2">
              {/* 左侧：输入区域 */}
              <Card>
                <CardHeader>
                  <CardTitle>创作设置</CardTitle>
                  <CardDescription>输入文字描述或上传参考图片来生成AI图片</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* 文字描述 */}
                  <div className="space-y-2">
                    <Label htmlFor="prompt">文字描述</Label>
                    <Textarea
                      id="prompt"
                      placeholder="例如：一只可爱的橙色小猫坐在阳光明媚的花园里，周围有五彩斑斓的花朵"
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      rows={4}
                      className="resize-none"
                    />
                  </div>

                  {/* 风格选择 */}
                  <div className="space-y-2">
                    <Label htmlFor="style">图片风格（可选）</Label>
                    <Select value={style} onValueChange={setStyle}>
                      <SelectTrigger id="style">
                        <SelectValue placeholder="选择风格" />
                      </SelectTrigger>
                      <SelectContent>
                        {IMAGE_STYLES.map((s) => (
                          <SelectItem key={s.value} value={s.value}>
                            {s.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* 参考图片上传 */}
                  <div className="space-y-2">
                    <Label>参考图片（可选）</Label>
                    <div className="space-y-3">
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isGenerating}
                      >
                        <Upload className="mr-2 h-4 w-4" />
                        上传参考图片
                      </Button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                        multiple
                        onChange={handleFileSelect}
                        className="hidden"
                      />

                      {uploadProgress > 0 && uploadProgress < 100 && (
                        <Progress value={uploadProgress} className="w-full" />
                      )}

                      {referenceImages.length > 0 && (
                        <div className="grid grid-cols-2 gap-2">
                          {referenceImages.map((file, index) => (
                            <div key={index} className="relative group">
                              <img
                                src={URL.createObjectURL(file)}
                                alt={`参考图片 ${index + 1}`}
                                className="w-full h-24 object-cover rounded-lg border border-border"
                              />
                              <Button
                                type="button"
                                size="icon"
                                variant="destructive"
                                className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                                onClick={() => removeReferenceImage(index)}
                              >
                                <X className="h-3 w-3" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 生成按钮 */}
                  <Button
                    onClick={handleGenerate}
                    disabled={isGenerating || (!prompt.trim() && referenceImages.length === 0)}
                    className="w-full"
                    size="lg"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        生成中...
                      </>
                    ) : (
                      <>
                        <Sparkles className="mr-2 h-4 w-4" />
                        生成图片
                      </>
                    )}
                  </Button>

                  {/* 提示信息 */}
                  <div className="rounded-lg bg-muted p-4 text-sm text-muted-foreground">
                    <p className="font-medium mb-2">💡 使用提示：</p>
                    <ul className="space-y-1 list-disc list-inside">
                      <li>支持中文描述，错误率仅8%</li>
                      <li>可上传最多14张参考图片</li>
                      <li>生成时间约2-30秒</li>
                      <li>支持2K/4K超清输出</li>
                    </ul>
                  </div>
                </CardContent>
              </Card>

              {/* 右侧：预览区域 */}
              <Card>
                <CardHeader>
                  <CardTitle>生成结果</CardTitle>
                  <CardDescription>生成的图片将在这里显示</CardDescription>
                </CardHeader>
                <CardContent>
                  {generatedImage ? (
                    <div className="space-y-4">
                      <div className="relative rounded-lg overflow-hidden border border-border bg-muted">
                        <img
                          src={generatedImage}
                          alt="生成的图片"
                          crossOrigin="anonymous"
                          className="w-full h-auto"
                        />
                      </div>
                      <Button
                        onClick={() => handleDownload(generatedImage)}
                        className="w-full"
                        variant="outline"
                      >
                        <Download className="mr-2 h-4 w-4" />
                        下载图片
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 text-center">
                      <div className="rounded-full bg-muted p-6 mb-4">
                        <ImageIcon className="h-12 w-12 text-muted-foreground" />
                      </div>
                      <p className="text-muted-foreground">
                        {isGenerating ? '正在生成图片，请稍候...' : '生成的图片将在这里显示'}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* 模型能力展示 */}
            <Card>
              <CardHeader>
                <CardTitle>Nana BananaPro 模型能力</CardTitle>
                <CardDescription>基于研究报告的真实数据</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <div className="space-y-2">
                    <div className="text-2xl font-bold text-primary">95%</div>
                    <div className="text-sm text-muted-foreground">多语言文字渲染准确率</div>
                  </div>
                  <div className="space-y-2">
                    <div className="text-2xl font-bold text-primary">99%</div>
                    <div className="text-sm text-muted-foreground">跨场景角色特征保留率</div>
                  </div>
                  <div className="space-y-2">
                    <div className="text-2xl font-bold text-primary">2.3秒</div>
                    <div className="text-sm text-muted-foreground">1024×1024图像生成时间</div>
                  </div>
                  <div className="space-y-2">
                    <div className="text-2xl font-bold text-primary">12.4</div>
                    <div className="text-sm text-muted-foreground">FID分数（优于竞品）</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 历史记录标签页 */}
          <TabsContent value="history" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>生成历史</CardTitle>
                <CardDescription>查看和管理您的图片生成历史记录</CardDescription>
              </CardHeader>
              <CardContent>
                {isLoadingHistory ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  </div>
                ) : history.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="rounded-full bg-muted p-6 mb-4">
                      <ImageIcon className="h-12 w-12 text-muted-foreground" />
                    </div>
                    <p className="text-muted-foreground">暂无生成历史</p>
                  </div>
                ) : (
                  <ScrollArea className="h-[600px]">
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                      {history.map((item) => (
                        <Card key={item.id} className="overflow-hidden">
                          <div className="relative aspect-square bg-muted">
                            <img
                              src={item.generated_image_url}
                              alt="生成的图片"
                              crossOrigin="anonymous"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <CardContent className="p-4 space-y-3">
                            <div className="space-y-2">
                              <p className="text-sm text-foreground line-clamp-2">
                                {item.prompt || '无描述'}
                              </p>
                              {item.style && (
                                <Badge variant="secondary">
                                  {IMAGE_STYLES.find((s) => s.value === item.style)?.label || item.style}
                                </Badge>
                              )}
                              <p className="text-xs text-muted-foreground">
                                {new Date(item.created_at).toLocaleString('zh-CN')}
                              </p>
                            </div>
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                className="flex-1"
                                onClick={() => handleDownload(item.generated_image_url, `generated-${item.id}.png`)}
                              >
                                <Download className="h-3 w-3 mr-1" />
                                下载
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => handleDeleteHistory(item.id)}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card mt-12">
        <div className="container mx-auto px-4 py-6 text-center text-sm text-muted-foreground">
          <p>© 2025 Nana BananaPro图片生成工具. Powered by AI.</p>
        </div>
      </footer>
    </div>
  );
}
