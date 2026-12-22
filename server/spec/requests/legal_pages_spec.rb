require 'rails_helper'
RSpec.describe 'Public app pages', type: :request do
  it 'serves privacy and support without login' do
    get '/privacy'
    expect(response).to have_http_status(:ok)
    expect(response.body).to include('Retention and deletion')
    get '/support'
    expect(response).to have_http_status(:ok)
    expect(response.body).to include('Help with your season')
    expect(response.body).to include('id="delete-account"', "request account deletion by email")
  end

  it "associates the Android package with the configured Play signing certificate" do
    fingerprint = ([ "AB" ] * 32).join(":")
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with("ANDROID_APP_SIGNING_SHA256").and_return(fingerprint.downcase)
    get "/.well-known/assetlinks.json"
    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to eq([ {
      "relation" => [ "delegate_permission/common.handle_all_urls" ],
      "target" => { "namespace" => "android_app", "package_name" => "day.shred",
                    "sha256_cert_fingerprints" => [ fingerprint ] }
    } ])
  end

  it "does not publish links for an absent or invalid certificate" do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with("ANDROID_APP_SIGNING_SHA256").and_return(nil, "wrong")
    2.times do
      get "/.well-known/assetlinks.json"
      expect(response).to have_http_status(:service_unavailable)
    end
  end
  it 'publishes only shared-day paths for the configured Apple team' do
    allow(Rails.application.credentials).to receive(:dig).with(:apple, :team_id).and_return('TESTTEAM')
    get '/.well-known/apple-app-site-association'
    expect(response).to have_http_status(:ok)
    expect(JSON.parse(response.body).dig('applinks', 'details', 0)).to eq('appID' => 'TESTTEAM.day.shred', 'paths' => [ '/d/*' ])
  end
end
