class Api::V1::PhotosController < ApplicationController
  before_action :set_photo, only: [ :original, :destroy ]

  def original
    return head :not_found unless @photo.image.attached?

    blob = @photo.image.blob
    response.headers["Cache-Control"] = "no-store"
    render json: {
      url: rails_blob_url(blob, disposition: :attachment, expires_in: 5.minutes),
      content_type: blob.content_type,
      byte_size: blob.byte_size
    }
  end

  def create
    upload_id = params[:upload_id].presence
    if upload_id && !upload_id.match?(/\A[\w-]{16,100}\z/)
      return render json: { error: "Invalid upload ID" }, status: :unprocessable_content
    end
    photo = if upload_id
      current_user.with_lock { save_photo(current_user.photos.find_or_initialize_by(upload_id: upload_id)) }
    else
      save_photo
    end
    if photo.persisted? && photo.image.attached?
      if photo.needs_server_variants?
        ExifExtractService.new(photo).extract_from_file
        SetNearestResortService.new(photo).set_nearest_resort
      end

      render json: photo, status: :created, serializer: Api::V1::PhotoSerializer
    else
      error_message = photo.errors.full_messages.presence || ["Failed to attach or save file."]
      error_message = ["No file provided."] if params[:file].blank?
      render json: { errors: error_message }, status: :unprocessable_content
    end
  end

  def destroy
    if @photo.destroy
      head :no_content
    else
      render json: { errors: @photo.errors.full_messages }, status: :unprocessable_content
    end
  end

  private

  def save_photo(photo = current_user.photos.build)
    return photo if photo.image.attached?

    photo.image.attach(params[:file]) if params[:file].present?
    photo.save if photo.image.attached?
    photo
  end

  def set_photo
    @photo = current_user.photos.find_by(id: params[:id])
    unless @photo
      render json: { error: "Photo not found or access denied" }, status: :not_found
    end
  end
end
