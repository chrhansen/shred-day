require "rails_helper"

RSpec.describe "Prepared mobile photos", type: :request do
  let(:user) { create(:user) }
  let(:headers) { { Authorization: "Bearer #{Mobile::CreateSessionService.new(user).create_session.token}" } }
  let(:upload_id) { "local_photo_#{SecureRandom.uuid}" }
  let(:path) { "/api/v1/mobile/photo_uploads" }
  def reserve
    post path, params: { upload_ids: [ upload_id ] }, headers: headers, as: :json
    expect(response).to have_http_status(:ok)
    response.parsed_body.first.fetch("id")
  end
  def jpeg
    fixture_file_upload(Rails.root.join("spec/fixtures/files/test_image.jpg"), "image/jpeg")
  end
  def complete(parts = { original: jpeg, preview: jpeg, full: jpeg })
    put "#{path}/#{upload_id}", params: parts, headers: headers
  end

  it "saves the day before any bytes arrive and serves device renditions without image jobs" do
    id = reserve
    expect(reserve).to eq(id)
    post "/api/v1/mobile/day_changes", params: { operation_id: SecureRandom.uuid, action_type: "save",
      day: { date: Date.current.to_s, resort_id: create(:resort).id, photo_ids: [ id ] } }, headers: headers, as: :json
    expect(response).to have_http_status(:ok)
    day = user.days.sole
    expect(day.photos.sole.id).to eq(id)
    expect(response.parsed_body.dig("day", "photos", 0, "full_url")).to be_nil
    expect(ActiveStorage::TransformJob).not_to receive(:perform_later)
    expect(ActiveStorage::AnalyzeJob).not_to receive(:perform_later)
    expect(ExifExtractService).not_to receive(:new)

    original = Rails.root.join("spec/fixtures/files/test_image.heic")
    complete(original: fixture_file_upload(original, "image/heic"), original_filename: "Powder morning.heic", preview: jpeg, full: jpeg,
      taken_at: "2026-12-07T10:00:00Z", latitude: "47.1", longitude: "11.1")
    expect(response).to have_http_status(:ok)
    photo = day.photos.sole.reload
    expect(photo.exif_state).to eq("extracted")
    expect(photo.image.download).to eq(File.binread(original))
    expect(photo.image.filename.to_s).to eq("Powder morning.heic")
    expect(photo.prepared_preview.filename.to_s).to eq("test_image.jpg")
    expect(photo.display_image(:preview)).to eq(photo.prepared_preview)
    expect(photo.display_image(:full)).to eq(photo.prepared_full)
    expect(response.parsed_body["preview_url"]).to include("/blobs/")
    expect(response.parsed_body["full_url"]).to include("/blobs/")
    expect { complete }.not_to change(ActiveStorage::Blob, :count)
    expect(response.parsed_body["id"]).to eq(id)
  end

  it "leaves an incomplete photo retryable if a rendition is invalid" do
    id = reserve
    complete(original: jpeg, full: jpeg, preview: fixture_file_upload(Rails.root.join("spec/fixtures/files/test_image.txt"), "image/jpeg"))
    expect(response).to have_http_status(:unprocessable_content)
    expect(Photo.find(id).image).not_to be_attached
    complete
    expect(response).to have_http_status(:ok)
  end

  it "cleans up partial uploads and reuses the reservation after storage recovers" do
    previous_adapter = ActiveJob::Base.queue_adapter
    ActiveJob::Base.queue_adapter = :inline
    id = reserve
    attempts = 0
    allow(ActiveStorage::Blob.service).to receive(:upload).and_wrap_original do |method, *args, **kwargs|
      attempts += 1
      raise IOError, "interrupted storage write" if attempts == 2
      method.call(*args, **kwargs)
    end
    expect {
      expect { complete }.to raise_error(IOError, "interrupted storage write")
    }.not_to change(ActiveStorage::Blob, :count)
    expect(Photo.find(id).image).not_to be_attached
    complete
    expect(response).to have_http_status(:ok)
    expect(response.parsed_body["id"]).to eq(id)
  ensure
    ActiveJob::Base.queue_adapter = previous_adapter
  end

  it "requires authentication and scopes reservations and completion to their owner" do
    post path, params: { upload_ids: [ upload_id ] }, as: :json
    expect(response).to have_http_status(:unauthorized)
    put "#{path}/#{upload_id}"
    expect(response).to have_http_status(:unauthorized)
    foreign = create(:user).photos.create!(upload_id: upload_id)
    complete
    expect(response).to have_http_status(:not_found)
    expect(reserve).not_to eq(foreign.id)
    expect(foreign.reload.image).not_to be_attached
  end
end
