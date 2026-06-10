from __future__ import annotations

from importlib import import_module
from pathlib import Path
import sys

from grpc_tools import protoc


def load_rating_proto():
    app_dir = Path(__file__).resolve().parents[1]
    project_dir = app_dir.parent
    proto_dir = project_dir / "proto"
    generated_dir = app_dir / "_generated"
    generated_dir.mkdir(parents=True, exist_ok=True)
    init_file = generated_dir / "__init__.py"
    if not init_file.exists():
        init_file.write_text("", encoding="utf-8")

    proto_file = proto_dir / "rating.proto"
    output_py = generated_dir / "rating_pb2.py"
    output_grpc = generated_dir / "rating_pb2_grpc.py"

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
            raise RuntimeError("No se pudo compilar proto/rating.proto")

    if str(generated_dir) not in sys.path:
        sys.path.insert(0, str(generated_dir))

    rating_pb2 = import_module("rating_pb2")
    rating_pb2_grpc = import_module("rating_pb2_grpc")
    return rating_pb2, rating_pb2_grpc
