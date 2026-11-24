#!/usr/bin/env fish
set ARTIFACT_DIR docs/artifacts/week4
mkdir -p $ARTIFACT_DIR
rm -f $ARTIFACT_DIR/hpa-timeline.log $ARTIFACT_DIR/k6-summary.json

echo "Starting HPA & pod metrics sampler..."
fish -c "
  while true
    date -u '+%Y-%m-%dT%H:%M:%SZ' >> $ARTIFACT_DIR/hpa-timeline.log
    kubectl get hpa,pods -n learn-auth >> $ARTIFACT_DIR/hpa-timeline.log
    kubectl top pods -n learn-auth >> $ARTIFACT_DIR/hpa-timeline.log 2>&1
    echo '---' >> $ARTIFACT_DIR/hpa-timeline.log
    sleep 15
  end
" &
set SAMPLER_PID $last_pid

echo "Running k6 load test against authn-service & note-service..."
docker run --rm -i \
    -e AUTHN_URL="https://authn-service.trevorops.dev" \
    -e NOTES_URL="https://note-service.trevorops.dev" \
    -v (pwd)/$ARTIFACT_DIR:/artifacts \
    grafana/k6 run --summary-export=/artifacts/k6-summary.json - <scripts/loadtest/k6-hpa-benchmark.js

echo "Waiting 2 minutes to capture post-peak HPA behavior..."
sleep 120

kill $SAMPLER_PID 2>/dev/null
echo "Done. Artifacts saved in $ARTIFACT_DIR/"
