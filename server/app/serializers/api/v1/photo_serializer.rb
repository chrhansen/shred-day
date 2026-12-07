module Api
  module V1
    class PhotoSerializer < ActiveModel::Serializer
      include Rails.application.routes.url_helpers # Needed for url_for

      attributes :id, :filename, :preview_url, :full_url, :taken_at, :latitude,
      :longitude, :exif_state, :photo_import_id, :draft_day_id

      belongs_to :resort, serializer: Api::V1::ResortSerializer

      def filename
        object.image.filename.to_s if object.image.attached?
      end

      def preview_url
        image_url(:preview)
      end

      def full_url
        image_url(:full)
      end

      private

      def image_url(size)
        image = object.display_image(size)
        url_for(image) if image
      rescue StandardError => e
        Rails.logger.error "Error generating #{size} URL for Photo ##{object.id}: #{e.message}"
        nil
      end
    end
  end
end
