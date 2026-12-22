class LegalPagesController < ActionController::Base
  def privacy
    render layout: false
  end

  def support
    render layout: false
  end

  def android_association
    fingerprint = ENV["ANDROID_APP_SIGNING_SHA256"].to_s.strip.upcase
    return head :service_unavailable unless fingerprint.match?(/\A(?:[0-9A-F]{2}:){31}[0-9A-F]{2}\z/)

    render json: [ {
      relation: [ "delegate_permission/common.handle_all_urls" ],
      target: { namespace: "android_app", package_name: "day.shred", sha256_cert_fingerprints: [ fingerprint ] }
    } ]
  end

  def apple_association
    team = ENV["APPLE_TEAM_ID"].presence || Rails.application.credentials.dig(:apple, :team_id)
    return head :service_unavailable if team.blank?

    bundle = ENV.fetch("APPLE_BUNDLE_ID", "day.shred")
    render json: { applinks: { apps: [], details: [ { appID: "#{team}.#{bundle}", paths: [ "/d/*" ] } ] } }
  end
end
