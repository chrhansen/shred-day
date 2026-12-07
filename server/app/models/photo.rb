class Photo < ApplicationRecord
  has_one_attached :image do |blob|
    # Define a preview variant: resize to fit 200x200 and convert to JPEG
    blob.variant :preview, resize_to_limit: [ 200, 200 ], format: :jpg, preprocessed: :needs_server_variants?
    blob.variant :full, resize_to_limit: [ 800, 800 ], format: :jpg, preprocessed: :needs_server_variants?
  end
  has_one_attached :prepared_preview
  has_one_attached :prepared_full

  def needs_server_variants?
    !image.blob.metadata["device_prepared"]
  end

  def display_image(size)
    return unless image.attached?
    return image.variant(size) if needs_server_variants?

    size == :preview ? prepared_preview : prepared_full
  end

  belongs_to :user
  belongs_to :day, optional: true
  belongs_to :photo_import, optional: true
  belongs_to :draft_day, optional: true
  belongs_to :resort, optional: true

  enum :exif_state, {
    pending: 0,
    extracted: 1,
    missing: 2
  }, prefix: true

  # validates :image, presence: true, blob: { content_type: ['image/png', 'image/jpeg', 'image/gif', 'image/heic', 'image/heif'], size_range: 1..(10.megabytes) }
end
