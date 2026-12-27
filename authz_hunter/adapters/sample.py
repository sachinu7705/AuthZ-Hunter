from authz_hunter.engine.scanner import run_lab_scan


class SampleAPIAdapter:

    target = "http://127.0.0.1:8000"

    def run(
        self,
        modules,
        rate=5,
        timeout=10,
        threshold=90
    ):

        return run_lab_scan(
            modules=modules,
            rate=rate,
            timeout=timeout,
            threshold=threshold
        )