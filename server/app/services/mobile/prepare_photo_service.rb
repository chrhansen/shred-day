module Mobile
  class PreparePhotoService
    class InvalidUpload < StandardError; end

    def initialize(photo, params)
      @photo, @params = photo, params
    end

    def attach_images
      return Result.new if @photo.image.attached?

      original = upload(:original)
      mime = Marcel::MimeType.for(original.tempfile)
      raise InvalidUpload, "Unsupported original image" unless %w[image/jpeg image/png image/heic image/heif image/avif image/webp image/gif image/tiff image/bmp].include?(mime)

      files = { image: [ original, mime, { device_prepared: true } ] }
      { prepared_preview: [ :preview, 200 ], prepared_full: [ :full, 800 ] }.each do |name, (field, limit)|
        file = upload(field)
        raise InvalidUpload, "Invalid #{field} JPEG" if file.size > 2.megabytes
        header = Vips::Image.jpegload(file.tempfile.path)
        raise InvalidUpload, "#{field} image is too large" if [ header.width, header.height ].max > limit
        files[name] = [ file, "image/jpeg", { width: header.width, height: header.height } ]
      end
      attributes = photo_attributes
      blobs = {}
      begin
        files.each do |name, (file, type, metadata)|
          filename = name == :image && @params[:original_filename].is_a?(String) && @params[:original_filename].presence
          blobs[name] = store_file(file, filename || file.original_filename, type, metadata)
        end
        @photo.with_lock do
          unless @photo.image.attached?
            @photo.update!(attributes.merge(blobs))
            SetNearestResortService.new(@photo).set_nearest_resort if @photo.latitude && @photo.longitude
            blobs.clear
          end
        end
      ensure
        blobs.each_value(&:purge_later)
      end
      Result.new
    rescue InvalidUpload, Vips::Error, ArgumentError => error
      Result.new(error.is_a?(InvalidUpload) ? error.message : "Invalid photo or capture metadata")
    end

    private

    def store_file(file, filename, type, metadata)
      key = ActiveStorage::Blob.generate_unique_secure_token
      file.rewind
      ActiveStorage::Blob.create_and_upload!(key: key, io: file, filename: filename,
        content_type: type, identify: false, metadata: metadata.merge(analyzed: true))
    rescue StandardError
      # Active Storage creates its database row before writing to the object store.
      ActiveStorage::Blob.find_by(key: key)&.purge_later
      raise
    end

    def upload(field)
      file = @params[field]
      raise InvalidUpload, "Missing #{field} image" unless file.is_a?(ActionDispatch::Http::UploadedFile) && file.size.positive?
      file
    end

    def photo_attributes
      captured = Time.iso8601(@params[:taken_at]) if @params[:taken_at].present?
      latitude = Float(@params[:latitude]) if @params[:latitude].present?
      longitude = Float(@params[:longitude]) if @params[:longitude].present?
      if latitude || longitude
        raise InvalidUpload, "Invalid photo location" unless latitude&.between?(-90, 90) && longitude&.between?(-180, 180)
      end
      { taken_at: captured, latitude: latitude, longitude: longitude,
        exif_state: (captured && latitude && longitude ? :extracted : :missing) }
    end

    class Result
      attr_reader :error
      def initialize(error = nil)
        @error = error
      end
      def attached?
        error.nil?
      end
    end
  end
end
