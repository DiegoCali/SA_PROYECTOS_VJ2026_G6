from __future__ import annotations

from importlib import import_module
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
import sys

from grpc_tools import protoc


_generated_dir: Path | None = None


def _get_generated_dir() -> Path:
    global _generated_dir
    if _generated_dir is not None:
        return _generated_dir

    app_dir = Path(__file__).resolve().parents[1]
    _generated_dir = app_dir / "_generated"
    _generated_dir.mkdir(parents=True, exist_ok=True)

    init_file = _generated_dir / "__init__.py"
    if not init_file.exists():
        init_file.write_text("", encoding="utf-8")

    if str(_generated_dir) not in sys.path:
        sys.path.insert(0, str(_generated_dir))

    return _generated_dir


def _compile_proto(proto_filename: str, module_name: str) -> tuple:
    generated_dir = _get_generated_dir()
    app_dir = Path(__file__).resolve().parents[1]
    proto_dir = app_dir.parent / "proto"

    proto_file = proto_dir / proto_filename
    if not proto_file.exists():
        raise FileNotFoundError(f"Proto file not found: {proto_file}")

    output_py = generated_dir / f"{module_name}_pb2.py"
    output_grpc = generated_dir / f"{module_name}_pb2_grpc.py"

    if not output_py.exists() or output_py.stat().st_mtime < proto_file.stat().st_mtime:
        result = protoc.main(
            [
                "grpc_tools.protoc",
                f"-I{proto_dir}",
                f"--python_out={generated_dir}",
                f"--grpc_python_out={generated_dir}",
                str(proto_file),
            ]
        )
        if result != 0:
            raise RuntimeError(f"Failed to compile {proto_filename}")

    if not output_py.exists():
        raise RuntimeError(f"Generated file not found after compilation: {output_py}")

    pb2 = _load_module_from_file(str(output_py), f"{module_name}_pb2")
    pb2_grpc = _load_module_from_file(str(output_grpc), f"{module_name}_pb2_grpc")
    return pb2, pb2_grpc


def _load_module_from_file(filepath: str, module_name: str):
    spec = spec_from_file_location(module_name, filepath)
    if spec is None or spec.loader is None:
        raise ImportError(f"Cannot load module from {filepath}")
    module = module_from_spec(spec)
    sys.modules[module_name] = module
    spec.loader.exec_module(module)
    return module


def load_recommendation_proto():
    return _compile_proto("recommendation.proto", "recommendation")


def load_history_proto():
    return _compile_proto("history_service.proto", "history_service")


def load_rating_proto():
    return _compile_proto("rating.proto", "rating")


def load_catalog_proto():
    return _compile_proto("catalog_service.proto", "catalog_service")
