import React, { useRef, useState } from 'react';
import { Upload, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import cmsService from '@/services/cmsService';

export default function CmsMediaField({
  id,
  label = 'Image URL',
  value = '',
  onChange,
  disabled = false,
  placeholder = 'https://... or upload an image',
}) {
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError('');
    try {
      const result = await cmsService.uploadMedia(file);
      const url = result?.url || result?.media_url || '';
      if (url && onChange) {
        onChange(url);
      } else {
        setUploadError('Upload succeeded, but no image URL was returned.');
      }
    } catch (err) {
      setUploadError(err?.response?.data?.message || err?.message || 'Failed to upload image.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-sm font-medium text-on-surface">
        {label}
      </Label>
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <Input
          id={id}
          type="text"
          value={value || ''}
          onChange={(e) => onChange?.(e.target.value)}
          placeholder={placeholder}
          disabled={disabled || uploading}
          className="h-11 bg-surface border-outline text-on-surface"
        />
        <div className="flex items-center gap-2 shrink-0">
          <Input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
          />
          <Button
            type="button"
            variant="outline"
            disabled={disabled || uploading}
            onClick={() => fileInputRef.current?.click()}
            className="h-11 px-4 gap-2 border-outline text-on-surface"
          >
            {uploading ? (
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <Upload className="size-4" aria-hidden="true" />
            )}
            <span>{uploading ? 'Uploading...' : 'Upload'}</span>
          </Button>
          {value && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={disabled || uploading}
              onClick={() => onChange?.('')}
              aria-label="Clear image URL"
              className="h-11 w-11 border-outline text-on-surface-variant"
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
      {value && (
        <div className="mt-2 rounded-lg border border-outline bg-surface-variant p-2 w-fit">
          <img
            src={value}
            alt="Preview"
            className="h-16 w-28 object-cover rounded-sm"
          />
        </div>
      )}
      {uploadError && (
        <p className="text-xs text-red-600" role="alert">
          {uploadError}
        </p>
      )}
    </div>
  );
}
