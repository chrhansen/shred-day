require 'rails_helper'
RSpec.describe 'Public app pages', type: :request do
  it 'serves privacy and support without login' do
    get '/privacy'
    expect(response).to have_http_status(:ok)
    expect(response.body).to include('Retention and deletion')
    expect(response.body).to include('href="mailto:hello@shred.day"')
    expect(response.body).not_to include('@gmail.com')
    get '/support'
    expect(response).to have_http_status(:ok)
    expect(response.body).to include('Help with your season')
    expect(response.body).to include('id="delete-account"', "request account deletion by email")
    expect(response.body).to include('href="mailto:hello@shred.day"', 'mailto:hello@shred.day?subject=Delete')
    expect(response.body).not_to include('@gmail.com')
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

  it "publishes each distinct Play signing certificate across Android versions" do
    certificates = %w[AA BB CC].map { |byte| ([ byte ] * 32).join(":") }
    configured = (certificates + [ certificates.first.downcase ]).join(", ")
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with("ANDROID_APP_SIGNING_SHA256").and_return(configured)

    get "/.well-known/assetlinks.json"

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body.dig(0, "target", "sha256_cert_fingerprints")).to eq(certificates)
  end

  it "does not publish a partial association if any certificate is missing or invalid" do
    valid = ([ "AB" ] * 32).join(":")
    invalid = [ nil, "", "wrong", "#{valid},wrong", "#{valid},", ",#{valid}" ]
    allow(ENV).to receive(:[]).and_call_original
    invalid.each do |value|
      allow(ENV).to receive(:[]).with("ANDROID_APP_SIGNING_SHA256").and_return(value)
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
