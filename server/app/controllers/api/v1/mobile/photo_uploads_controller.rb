class Api::V1::Mobile::PhotoUploadsController < ApplicationController
  def create
    ids = params[:upload_ids]
    unless ids.is_a?(Array) && ids.size.between?(1, 100) &&
        ids.all? { |id| id.is_a?(String) && id.match?(/\Alocal_photo_[\w-]{4,88}\z/) }
      return render json: { error: "Invalid photo upload IDs" }, status: :unprocessable_content
    end

    photos = current_user.with_lock do
      ids.uniq.map { |id| current_user.photos.find_or_create_by!(upload_id: id) }
    end
    render json: photos.map { |photo| { id: photo.id, upload_id: photo.upload_id } }
  end

  def update
    photo = current_user.photos.find_by!(upload_id: params[:upload_id])
    result = Mobile::PreparePhotoService.new(photo, params).attach_images
    if result.attached?
      render json: photo, serializer: Api::V1::PhotoSerializer
    else
      render json: { error: result.error }, status: :unprocessable_content
    end
  rescue ActiveRecord::RecordNotFound
    render json: { error: "Photo no longer exists" }, status: :not_found
  end
end
