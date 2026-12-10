"""Secure image validation and in-memory normalization utilities."""

import io
import tempfile
from pathlib import Path
from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError

from app.config import settings


ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "image/heic",
    "image/heif",
}

MAX_DIMENSION = 1600


async def validate_and_prepare_image(upload: UploadFile) -> tuple[bytes, str]:
    """
    Validate uploaded image type, size, and integrity.
    Processes via an isolated temporary directory that is deleted immediately.
    Returns normalized (image_bytes, mime_type).
    """
    if not upload:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An image file is required.",
        )

    content_type = (upload.content_type or "").lower().split(";")[0].strip()
    if content_type and content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported image format '{content_type}'. Please upload JPEG, PNG, or WebP.",
        )

    raw_bytes = await upload.read()
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty.",
        )

    if len(raw_bytes) > settings.max_image_size_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Image exceeds maximum size limit of {settings.max_image_size_mb} MB.",
        )

    # Use a secure temporary directory that cleans up immediately on exit
    with tempfile.TemporaryDirectory(prefix="raahai_") as tmp_dir:
        tmp_path = Path(tmp_dir) / "upload_image"
        tmp_path.write_bytes(raw_bytes)

        try:
            with Image.open(tmp_path) as img:
                img.verify()

            with Image.open(tmp_path) as img:
                img = ImageOps.exif_transpose(img)
                if img.mode not in ("RGB", "L"):
                    img = img.convert("RGB")
                elif img.mode == "L":
                    img = img.convert("RGB")

                if max(img.size) > MAX_DIMENSION:
                    img.thumbnail((MAX_DIMENSION, MAX_DIMENSION), Image.Resampling.LANCZOS)

                out_buffer = io.BytesIO()
                img.save(out_buffer, format="JPEG", quality=88, optimize=True)
                return out_buffer.getvalue(), "image/jpeg"
        except (UnidentifiedImageError, OSError) as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or corrupted image file. Please capture or upload a valid photo.",
            ) from exc
