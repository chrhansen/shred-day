require "rails_helper"
require "puma"
require "puma/configuration"
require "puma/events"

RSpec.describe "Puma worker idle shutdown" do
  it "requests Puma's nonblocking graceful stop when the queue drains" do
    allow(ENV).to receive(:fetch).and_call_original
    allow(ENV).to receive(:fetch).with("WORKER_WAKE_TOKEN").and_return("test-token")
    allow(WorkerLifecycle).to receive(:new).and_return(instance_double(WorkerLifecycle, drain_if_idle: true))
    allow(Process).to receive(:kill)

    events = Puma::Events.new
    config = Puma::Configuration.new(config_files: [ Rails.root.join("config/puma_worker.rb").to_s ], events: events)
    config.configure { |_, worker_dsl| allow(worker_dsl).to receive(:sleep) }
    expect(events).to receive(:after_booted) { |&start_monitor| start_monitor.call.value }
    config.load

    expect(Process).to have_received(:kill).with("INT", Process.pid).once
  end
end
